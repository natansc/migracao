import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ErpIntegration } from './erp-integration.interface';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class SiengeIntegration implements ErpIntegration {
  private readonly logger = new Logger(SiengeIntegration.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly crypto: CryptoService,
  ) {}

  async autenticar(config: any): Promise<string> {
    if (!config) throw new Error('Configuração do Sienge não fornecida.');
    
    const senhaReal = this.crypto.decrypt(config.password);
    const auth = Buffer.from(`${config.username}:${senhaReal}`).toString('base64');
    return `Basic ${auth}`;
  }

  async buscarContasAPagar(configDaApi: any, idConsulta?: string, parametros?: any): Promise<any[]> {
    try {
      const authHeader = await this.autenticar(configDaApi);
      const baseUrl = configDaApi.host || 'https://api.sienge.com.br';

      const response = await firstValueFrom(
        this.httpService.get(`${baseUrl}/bills`, {
          headers: { Authorization: authHeader },
          params: {
            startDate: '2024-01-01', 
            endDate: '2024-12-31',
            limit: 200,
          },
        }),
      );

      return response.data.results || []; 
    } catch (error: any) {
      this.logger.error('Erro ao extrair dados do Sienge', error.message);
      throw new Error('Falha na extração do Sienge.');
    }
  }
}