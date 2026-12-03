import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ErpIntegration } from './erp-integration.interface';
import { PrismaService } from '../../database/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';

@Injectable()
export class UauIntegration implements ErpIntegration {
  private readonly logger = new Logger(UauIntegration.name);
  private readonly baseUrl = 'https://snetglobaltec.com.br:90/UAUApi_Integracao'; // Ajuste a URL se necessário

  constructor(
    private readonly httpService: HttpService,
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async autenticar(): Promise<{ token: string, config: any }> {
    const config = await this.prisma.apiIntegration.findFirst({
      where: { name: { contains: 'UAU', mode: 'insensitive' } },
    });
    if (!config) throw new Error('Configuração do UAU não encontrada na tabela de APIs.');

    const senhaReal = this.crypto.decrypt(config.password);

    const response = await firstValueFrom(
      this.httpService.post(`${this.baseUrl}/api/v1.0/Usuario/Autenticar`, {
        login: config.username,
        senha: senhaReal, 
      }),
    );
    return { token: response.data.token, config }; 
  }

  // Agora recebe o ID e os Parâmetros (mas eles são opcionais)
  async buscarContasAPagar(idConsultaDto?: string, parametrosDto?: any): Promise<any[]> {
    try {
      const { token, config } = await this.autenticar();

      // 1. Define o ID da Consulta (Prioridade: DTO > Banco de Dados)
      const confDb = config.configuracaoExtracao as any || {};
      const idConsulta = idConsultaDto || confDb.idConsulta;

      if (!idConsulta) {
        throw new BadRequestException('ID da consulta não informado e não configurado no cadastro da API.');
      }

      // 2. Define os Parâmetros (Prioridade: DTO > Banco de Dados)
      const parametros = parametrosDto || confDb.parametros || {};

      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}/api/v1.0/Consulta/Executar/${idConsulta}`,
          parametros,
          { headers: { Authorization: `Bearer ${token}` } },
        ),
      );

      return response.data; 
    } catch (error) {
      this.logger.error('Erro ao extrair dados do UAU', error);
      throw error;
    }
  }
}