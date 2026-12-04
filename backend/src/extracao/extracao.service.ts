import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { UauIntegration } from './integrations/uau.integration';
import { SiengeIntegration } from './integrations/sienge.integration';
import { ExtrairUauDto } from './dto/extrair-uau.dto';

@Injectable()
export class ExtracaoService {
  constructor(
    private prisma: PrismaService,
    private uauIntegration: UauIntegration,
    private siengeIntegration: SiengeIntegration,
  ) {}

  async extrairDoUau(dto: ExtrairUauDto) {
    const config = await this.prisma.apiIntegration.findFirst({
      where: { name: { contains: 'UAU', mode: 'insensitive' } }
    });
    if (!config) throw new NotFoundException('Integração UAU não encontrada.');

    const dados = await this.uauIntegration.buscarContasAPagar(config, dto.idConsulta, dto.parametros);
    
    const registros = dados.map(linha => ({
      origem: 'UAU',
      dadosBrutos: linha, 
      status: 'PENDENTE',
    }));

    await this.prisma.contaPagarStaging.createMany({ data: registros });
    return { message: `UAU: ${registros.length} registros importados para validação.` };
  }

  async extrairDoSienge() {
    const dados = await this.siengeIntegration.buscarContasAPagar();
    
    const registros = dados.map(linha => ({
      origem: 'SIENGE',
      dadosBrutos: linha,
      status: 'PENDENTE',
    }));

    await this.prisma.contaPagarStaging.createMany({ data: registros });
    return { message: `Sienge: ${registros.length} registros importados para validação.` };
  }

  async listarStaging() {
    return this.prisma.contaPagarStaging.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async aprovarRegistro(id: number) {
    // ... (mantenha o seu código de aprovação original aqui, está intacto)
    const staging = await this.prisma.contaPagarStaging.findUnique({ where: { id } });
    if (!staging) throw new Error('Registro não encontrado.');

    const dados = staging.dadosBrutos as any;
    let contaOficial;

    if (staging.origem === 'UAU') {
      contaOficial = {
        origem: 'UAU',
        chaveOrigem: dados.chave || null,
        fornecedorNome: dados.nome_pes || 'Fornecedor Desconhecido',
        fornecedorDoc: dados.cpf_pes_formatado || null,
        descricao: dados.Descricao || 'Sem descrição',
        valor: Number(dados.ValorParcela || 0),
        dataVencimento: new Date(dados.DataVencParc_Pag || new Date()),
        dataEmissao: dados.DataEmissao_Pag ? new Date(dados.DataEmissao_Pag) : null,
        status: dados.Satus === 'Pago' ? 'Pago' : 'A Pagar',
        detalhesOrigem: dados,
      };
    } else {
      contaOficial = {
        origem: 'SIENGE',
        chaveOrigem: String(dados.id),
        fornecedorNome: dados.creditorName || 'Fornecedor Sienge',
        fornecedorDoc: dados.creditorDocument || null,
        descricao: dados.notes || 'Sem descrição',
        valor: Number(dados.totalInvoiceAmount || 0),
        dataVencimento: new Date(dados.dueDate || new Date()),
        dataEmissao: dados.issueDate ? new Date(dados.issueDate) : null,
        status: 'A Pagar', 
        detalhesOrigem: dados,
      };
    }

    await this.prisma.$transaction([
      this.prisma.contaPagar.create({ data: contaOficial }),
      this.prisma.contaPagarStaging.update({
        where: { id },
        data: { status: 'APROVADO' },
      }),
    ]);

    return { message: 'Registro aprovado e enviado para Contas a Pagar!' };
  }
  
  async executarExtracao(apiIntegrationId: number) {
    const integration = await this.prisma.apiIntegration.findUnique({
      where: { id: apiIntegrationId },
    });

    if (!integration) throw new NotFoundException('API não encontrada.');

    const nomeErp = integration.name.toUpperCase();

    const lote = await this.prisma.loteExtracao.create({
      data: {
        origem: nomeErp.includes('UAU') ? 'UAU' : 'SIENGE',
        status: 'PENDENTE',
      },
    });

    try {
      let dados: any[] = [];

      if (nomeErp.includes('UAU')) {
        const config = integration.configuracaoExtracao as any;
        dados = await this.uauIntegration.buscarContasAPagar(
          integration, 
          config?.idConsulta, 
          config?.parametros
        );
      } else if (nomeErp.includes('SIENGE')) {
        dados = await this.siengeIntegration.buscarContasAPagar();
      } else {
        throw new BadRequestException('ERP não suportado para extração automática.');
      }

      const registros = dados.map((linha) => ({
        origem: nomeErp.includes('UAU') ? 'UAU' : 'SIENGE',
        dadosBrutos: linha,
        status: 'PENDENTE',
        loteId: lote.id, // <--- Vinculando ao lote
      }));

      if (registros.length > 0) {
        await this.prisma.contaPagarStaging.createMany({ data: registros });
      }

      const loteAtualizado = await this.prisma.loteExtracao.update({
        where: { id: lote.id },
        data: { 
          totalRecords: registros.length,
          status: 'AGUARDANDO_ANALISE',
        },
      });

      return { 
        message: `${registros.length} registros importados com sucesso!`,
        lote: loteAtualizado
      };

    } catch (error) {
      await this.prisma.loteExtracao.update({
        where: { id: lote.id },
        data: { status: 'ERRO' },
      });
      throw error;
    }
  }

  async listarLotes() {
    return this.prisma.loteExtracao.findMany({
      orderBy: { dataHora: 'desc' },
    });
  }

  async listarRegistrosPorLote(loteId: string) {
    console.log(`[DEBUG] Buscando registros para o loteId: ${loteId}`);
    const resultado = await this.prisma.contaPagarStaging.findMany({
      where: { loteId },
      orderBy: { createdAt: 'asc' },
    });
    console.log(`[DEBUG] Encontrados ${resultado.length} registros.`);
    return resultado;
  }

  // NOVO MÉTODO: DELETAR LOTE
  async deletarLote(loteId: string) {
    return this.prisma.loteExtracao.delete({
      where: { id: loteId },
    });
  }
}