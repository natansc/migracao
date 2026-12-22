import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class UauAnexoIntegration {
  private readonly logger = new Logger(UauAnexoIntegration.name);

  constructor(
    private readonly http: HttpService,
    private readonly crypto: CryptoService,
  ) {}

  private url(base: string, path: string): string {
    return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
  }

  private token(config: any): string {
    if (!config.token) throw new BadRequestException('Token UAU não cadastrado.');
    try { return this.crypto.decrypt(config.token).replace(/[^\x20-\x7E]/g, '').trim(); }
    catch { return config.token; }
  }

  async autenticar(config: any): Promise<string> {
    const senha = this.crypto.decrypt(config.password);
    const body = JSON.stringify({ Login: config.username, Senha: senha });
    const { data } = await firstValueFrom(
      this.http.post(
        this.url(config.host, '/api/v1.0/Autenticador/AutenticarUsuario'),
        body,
        {
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body).toString(),
            'X-INTEGRATION-Authorization': this.token(config),
            'User-Agent': 'PostmanRuntime/7.36.0',
          },
          httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false }),
        },
      ),
    );
    return data;
  }

  async consultarAnexos(config: any, idConsulta: string, parametros: Record<string, unknown>): Promise<any[]> {
    const sessionToken = await this.autenticar(config);
    const parametersArray: string[] = [];
    for (const [k, v] of Object.entries(parametros)) {
      parametersArray.push(k, String(v));
    }
    const body = JSON.stringify({ Id: idConsulta, Personalizado: '1', Parameters: parametersArray });
    try {
      const { data } = await firstValueFrom(
        this.http.post(
          this.url(config.host, '/api/v1.0/RotinasGerais/ExecutarConsultaGeral'),
          body,
          {
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(body).toString(),
              'X-INTEGRATION-Authorization': this.token(config),
              'Authorization': String(sessionToken),
              'User-Agent': 'PostmanRuntime/7.36.0',
            },
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false }),
          },
        ),
      );
      return Array.isArray(data) ? data : [];
    } catch (err: any) {
      this.logger.error('UAU consultarAnexos falhou', err.response?.data || err.message);
      throw new BadRequestException(err.response?.data?.Descricao || 'Falha na consulta UAU.');
    }
  }

  async baixarArquivo(config: any, numArq: number): Promise<string> {
    const sessionToken = await this.autenticar(config);
    const body = JSON.stringify({ Num_arq: numArq });
    try {
      const { data } = await firstValueFrom(
        this.http.post(
          this.url(config.host, '/api/v1.0/Anexo/RetornaArquivoEmBytes'),
          body,
          {
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(body).toString(),
              'X-INTEGRATION-Authorization': this.token(config),
              'Authorization': String(sessionToken),
              'User-Agent': 'PostmanRuntime/7.36.0',
            },
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false }),
          },
        ),
      );
      // A API retorna o base64 do arquivo
      return typeof data === 'string' ? data : (data?.Arquivo || data?.arquivo || '');
    } catch (err: any) {
      this.logger.error(`UAU baixarArquivo numArq=${numArq} falhou`, err.response?.data || err.message);
      throw new BadRequestException(err.response?.data?.Descricao || 'Falha no download UAU.');
    }
  }

  async enviarArquivo(config: any, payload: {
    Identificador_arq: string;
    Empresa_arq: string | number;
    Caminho_arq: string;
    UsrCad_arq: string;
    NomeArquivo: string;
    Extensao: string;
    ArquivoBase64: string;
  }): Promise<any> {
    const sessionToken = await this.autenticar(config);
    const body = JSON.stringify(payload);
    try {
      const { data } = await firstValueFrom(
        this.http.post(
          this.url(config.host, '/api/v1.0/Anexo/AnexarArquivosBase64Request'),
          body,
          {
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(body).toString(),
              'X-INTEGRATION-Authorization': this.token(config),
              'Authorization': String(sessionToken),
              'User-Agent': 'PostmanRuntime/7.36.0',
            },
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false }),
          },
        ),
      );
      return data;
    } catch (err: any) {
      this.logger.error('UAU enviarArquivo falhou', err.response?.data || err.message);
      throw new BadRequestException(err.response?.data?.Descricao || 'Falha no envio UAU.');
    }
  }
}
