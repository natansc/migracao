import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service'; 
import { UauIntegration } from './integrations/uau.integration'; 
import { SiengeIntegration } from './integrations/sienge.integration';

@Injectable()
export class ExtracaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uauIntegration: UauIntegration,
    private readonly siengeIntegration: SiengeIntegration,
  ) {}

  // CORREÇÃO 1: integracaoId agora é number
  async executarExtracao(integracaoId: number) {
    // 1. Busca a integração no banco
    const integracao = await this.prisma.apiIntegration.findUnique({
      where: { id: integracaoId },
    });

    if (!integracao) throw new NotFoundException('Integração não encontrada');

    // 2. Cria o Lote (Pai)
    // CORREÇÃO 2: Usando 'integracao.name' em vez de 'origem'
    const lote = await this.prisma.loteExtracao.create({
      data: {
        origem: integracao.name || 'DESCONHECIDO', 
        status: 'PENDENTE',
      },
    });

    try {
      let dadosApi: any[] = [];
      
      // CORREÇÃO 3: O nome da função real de extração
      // ATENÇÃO: Troque '.buscarDados' pelo nome real da função que você usa 
      // dentro da sua UauIntegration e SiengeIntegration (ex: .extract(), .fetch(), .executar())
      if (integracao.name.includes('UAU')) {
        dadosApi = await (this.uauIntegration as any).buscarDados(integracaoId);
      } else if (integracao.name.includes('SIENGE')) {
        dadosApi = await (this.siengeIntegration as any).buscarDados(integracaoId);
      }

      // 4. Salva os registros (Filhos) vinculados ao Lote
      if (dadosApi && dadosApi.length > 0) {
        await this.prisma.contaPagarStaging.createMany({
          data: dadosApi.map((item) => ({
            loteId: lote.id,
            dadosBrutos: item,
            status: 'PENDENTE',
          })),
        });
      }

      // 5. Atualiza o Lote com o total
      return await this.prisma.loteExtracao.update({
        where: { id: lote.id },
        data: { 
          totalRecords: dadosApi ? dadosApi.length : 0,
          status: 'AGUARDANDO_ANALISE' 
        },
      });

    } catch (error) {
      // Se der erro, marca o lote como erro
      await this.prisma.loteExtracao.update({
        where: { id: lote.id },
        data: { status: 'ERRO' },
      });
      throw error;
    }
  }

  // Rota para preencher o filtro da tela
  async listarLotes() {
    return this.prisma.loteExtracao.findMany({
      orderBy: { dataHora: 'desc' },
    });
  }

  // Rota para preencher a Grid
  async listarRegistrosPorLote(loteId: string) {
    return this.prisma.contaPagarStaging.findMany({
      where: { loteId },
      orderBy: { createdAt: 'asc' },
    });
  }
}