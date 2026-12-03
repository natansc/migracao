import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as https from 'https';
import { ErpIntegration } from './erp-integration.interface';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class UauIntegration implements ErpIntegration {
  private readonly logger = new Logger(UauIntegration.name);
  private readonly insecureHttpsAgent = new https.Agent({
    rejectUnauthorized: false,
  });

  constructor(
    private readonly httpService: HttpService,
    private readonly crypto: CryptoService,
  ) {}

  private joinUrl(base: string, path: string): string {
    const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    return `${cleanBase}/${cleanPath}`;
  }

  private getIntegrationToken(config: any): string {
    if (!config?.token) {
      throw new BadRequestException('Token de integração não cadastrado.');
    }

    let tokenLimpo = '';
    try {
      tokenLimpo = this.crypto.decrypt(config.token);
    } catch {
      tokenLimpo = config.token;
    }

    const sanitized = String(tokenLimpo).replace(/[^\x20-\x7E]/g, '').trim();
    if (!sanitized) {
      throw new BadRequestException('Token de integração inválido após sanitização.');
    }

    return sanitized;
  }

  private extractAuthToken(data: any): string | null {
    if (!data) return null;

    if (typeof data === 'string') {
      const cleaned = data
        .replace(/^"+|"+$/g, '')
        .replace(/^Bearer\s+/i, '')
        .trim();
      return cleaned.length > 0 ? cleaned : null;
    }

    if (typeof data === 'object') {
      if (data.Sucesso === false || data.sucesso === false) {
        return null;
      }

      const candidate =
        data.token ??
        data.Token ??
        data.accessToken ??
        data.AccessToken ??
        data.jwt ??
        data.Jwt ??
        data.retorno ??
        data.Retorno;

      if (typeof candidate === 'string' && candidate.trim().length > 0) {
        return candidate
          .replace(/^"+|"+$/g, '')
          .replace(/^Bearer\s+/i, '')
          .trim();
      }
    }

    return null;
  }

  async autenticar(config: any): Promise<string> {
    if (!config?.host || !config?.username || !config?.password) {
      throw new BadRequestException(
        'Configuração de autenticação incompleta (host, usuário ou senha ausentes).',
      );
    }

    const senhaReal = this.crypto.decrypt(config.password);
    const integrationToken = this.getIntegrationToken(config);
    const url = this.joinUrl(config.host, '/api/v1.0/Autenticador/AutenticarUsuario');

    const bodyString = JSON.stringify({
      Login: config.username,
      Senha: senhaReal,
    });

    this.logger.debug(
      `Autenticando no UAU | url=${url} | user=${config.username} | bodyBytes=${Buffer.byteLength(bodyString)}`,
    );

    try {
      const response = await firstValueFrom(
        this.httpService.post(url, bodyString, {
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(bodyString).toString(),
            'X-INTEGRATION-Authorization': integrationToken,
            Accept: '*/*',
            'User-Agent': 'PostmanRuntime/7.36.0',
            'Accept-Encoding': 'gzip, deflate, br',
            Connection: 'close',
          },
          httpsAgent: this.insecureHttpsAgent,
        }),
      );

      this.logger.log(
        `[DEBUG AUTENTICADOR] Retorno bruto do UAU: ${JSON.stringify(response?.data)}`,
      );

      const token = this.extractAuthToken(response?.data);

      if (!token) {
        this.logger.warn(
          `Autenticação no UAU não retornou token válido | status=${response?.status} | payload=${JSON.stringify(response?.data)}`,
        );
        throw new BadRequestException(
          response?.data?.Descricao ||
            response?.data?.descricao ||
            response?.data?.Mensagem ||
            'Falha na autenticação: resposta do UAU sem token válido.',
        );
      }

      this.logger.log(
        `Autenticado com sucesso no UAU | user="${config.username}" | tokenExtraido="${token}"`,
      );
      return token;
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      const apiMessage =
        error?.response?.data?.Descricao ||
        error?.response?.data?.descricao ||
        error?.response?.data?.Mensagem ||
        error?.response?.data?.message ||
        error?.message;

      this.logger.error(
        `Falha na autenticação UAU | status=${error?.response?.status ?? 'N/A'} | detalhe=${JSON.stringify(error?.response?.data ?? apiMessage)}`,
      );

      throw new BadRequestException(
        apiMessage ? `Falha na autenticação no UAU: ${apiMessage}` : 'Falha na autenticação no UAU.',
      );
    }
  }

  async buscarContasAPagar(
    configDaApi: any,
    idConsultaDto?: string,
    parametrosDto?: any,
  ): Promise<any[]> {
    try {
      const token = await this.autenticar(configDaApi);
      const bearerHeader = `${token}`;

      const idConsulta = idConsultaDto || '0';
      const parametros = parametrosDto || {};
      const integrationToken = this.getIntegrationToken(configDaApi);

      const parametersArray: string[] = [];
      if (typeof parametros === 'object' && parametros !== null) {
        for (const [key, value] of Object.entries(parametros)) {
          parametersArray.push(key, String(value));
        }
      }

      const bodyString = JSON.stringify({
        Id: idConsulta,
        Personalizado: '1',
        Parameters: parametersArray,
      });
      const url = this.joinUrl(
        configDaApi.host,
        '/api/v1.0/RotinasGerais/ExecutarConsultaGeral',
      );

      this.logger.debug(
        `[DEBUG CONTAS A PAGAR] url=${url} | Authorization="${bearerHeader}" | body=${bodyString}`,
      );

      const response = await firstValueFrom(
        this.httpService.post(url, bodyString, {
          headers: {
            'X-INTEGRATION-Authorization': integrationToken,
            Authorization: bearerHeader,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(bodyString).toString(),
            Accept: '*/*',
            'User-Agent': 'PostmanRuntime/7.36.0',
            Connection: 'close',
          },
          httpsAgent: this.insecureHttpsAgent,
        }),
      );

      const payload = response?.data;

      if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
        if (payload.Sucesso === false || payload.sucesso === false || payload.Descricao) {
          throw new BadRequestException(
            payload.Descricao || payload.descricao || payload.Mensagem || 'UAU retornou erro na consulta.',
          );
        }

        const possibleList =
          payload.Dados ?? payload.dados ?? payload.Resultado ?? payload.resultado ?? payload.Itens ?? payload.itens;

        if (Array.isArray(possibleList)) {
          return possibleList;
        }
      }

      if (Array.isArray(payload)) {
        return payload;
      }

      this.logger.warn(
        `[DEBUG CONTAS A PAGAR] Retorno inesperado do UAU: ${JSON.stringify(payload)}`,
      );
      return payload ? [payload] : [];
    } catch (error: any) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      const detail = error?.response?.data ?? error?.message;
      this.logger.error(
        `Erro ao extrair dados do UAU | status=${error?.response?.status ?? 'N/A'} | detalhe=${JSON.stringify(detail)}`,
      );

      throw new BadRequestException(
        error?.response?.data?.Descricao ||
          error?.response?.data?.descricao ||
          error?.response?.data?.Mensagem ||
          error?.message ||
          'Falha na extração do UAU.',
      );
    }
  }
}