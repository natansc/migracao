import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ErpIntegration } from './erp-integration.interface';
import { PrismaService } from '../../database/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class SiengeIntegration implements ErpIntegration {
  private readonly logger = new Logger(SiengeIntegration.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async autenticar(): Promise<string> {
    const config = await this.prisma.apiIntegration.findFirst({
      where: { name: { contains: 'Sienge', mode: 'insensitive' } },
    });
    if (!config) throw new Error('Configuração do Sienge não encontrada.');

    const senhaReal = this.crypto.decrypt(config.password);
    // Sienge usa Basic Auth (base64 de usuario:senha)
    const auth = Buffer.from(`${config.username}:${senhaReal}`).toString('base64');
    return `Basic ${auth}`;
  }

  async buscarContasAPagar(): Promise<any[]> {
    try {
      const authHeader = await this.autenticar();
      const config = await this.prisma.apiIntegration.findFirst({
        where: { name: { contains: 'Sienge', mode: 'insensitive' } },
      });

      // Usa o host cadastrado (ex: https://api.sienge.com.br/nome_cliente/public/api/v1)
      const baseUrl = config?.host || 'https://api.sienge.com.br';

      const response = await firstValueFrom(
        this.httpService.get(`${baseUrl}/bills`, {
          headers: { Authorization: authHeader },
          params: {
            startDate: '2024-01-01', // Idealmente, parametrizar isso
            endDate: '2024-12-31',
            limit: 200,
          },
        }),
      );

      return response.data.results || []; // A doc do Sienge retorna { results: [...] }
    } catch (error) {
      this.logger.error('Erro ao extrair dados do Sienge', error);
      throw new Error('Falha na extração do Sienge.');
    }
  }
}