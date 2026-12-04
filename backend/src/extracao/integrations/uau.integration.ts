import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ErpIntegration } from './erp-integration.interface';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class UauIntegration implements ErpIntegration {
  private readonly logger = new Logger(UauIntegration.name);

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
    if (!config.token) throw new BadRequestException('Token não cadastrado.');
    let tokenLimpo = '';
    try { tokenLimpo = this.crypto.decrypt(config.token); } catch (e) { tokenLimpo = config.token; }
    return tokenLimpo.replace(/[^\x20-\x7E]/g, '').trim();
  }

  async autenticar(config: any): Promise<string> {
    const senhaReal = this.crypto.decrypt(config.password);
    const integrationToken = this.getIntegrationToken(config);
    const url = this.joinUrl(config.host, '/api/v1.0/Autenticador/AutenticarUsuario');

    const bodyString = JSON.stringify({ Login: config.username, Senha: senhaReal });
    
    console.log("\n================ [DEBUG UAU] AUTENTICANDO ================");
    console.log("🎫 TOKEN:", JSON.stringify(integrationToken));
    console.log("BODY TAMANHO:", Buffer.byteLength(bodyString));
    console.log("==========================================================\n");

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          url, 
          bodyString, 
          {
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(bodyString).toString(),
              'X-INTEGRATION-Authorization': integrationToken,
              'Accept': '*/*',
              'User-Agent': 'PostmanRuntime/7.36.0',
              'Accept-Encoding': 'gzip, deflate, br',
              'Connection': 'close',
            },
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false })
          }
        ),
      );
      return response.data; 
    } catch (error: any) {
      console.log("\n❌ [ERRO UAU] FALHA NA AUTENTICAÇÃO ❌");
      console.log("O UAU respondeu:", error.response?.data);
      console.log("================================================\n");
      throw new BadRequestException(
        error.response?.data?.Descricao || 'Falha na autenticação.'
      );
    }
  }

  async buscarContasAPagar(configDaApi: any, idConsultaDto?: string, parametrosDto?: any): Promise<any[]> {
    try {
      const token = await this.autenticar(configDaApi);

      const idConsulta = idConsultaDto || '0'; 
      const parametros = parametrosDto || {};
      const integrationToken = this.getIntegrationToken(configDaApi);

      const parametersArray: string[] = [];
      if (typeof parametros === 'object' && parametros !== null) {
        for (const [key, value] of Object.entries(parametros)) {
          parametersArray.push(key, String(value));
        }
      }

      const bodyString = JSON.stringify({ Id: idConsulta, Personalizado: "1", Parameters: parametersArray });
      const url = this.joinUrl(configDaApi.host, '/api/v1.0/RotinasGerais/ExecutarConsultaGeral');

      const response = await firstValueFrom(
        this.httpService.post(
          url,
          bodyString,
          { 
            headers: { 
              'X-INTEGRATION-Authorization': integrationToken, 
              'Authorization': `${token}`,              
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(bodyString).toString(),
              'User-Agent': 'PostmanRuntime/7.36.0',
              'Connection': 'close'
            },
            httpsAgent: new (require('https').Agent)({ rejectUnauthorized: false })
          },
        ),
      );

      return response.data; 
    } catch (error: any) {
      this.logger.error('Erro ao extrair dados do UAU. Detalhe:', error.response?.data || error.message);
      throw new BadRequestException(error.response?.data?.Descricao || 'Falha na extração do UAU.');
    }
  }
}