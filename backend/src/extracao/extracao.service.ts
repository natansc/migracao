import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { UauIntegration } from './integrations/uau.integration';
import { SiengeIntegration } from './integrations/sienge.integration';

@Injectable()
export class ExtracaoService {
  constructor(
    private prisma: PrismaService,
    private uauIntegration: UauIntegration,
    private siengeIntegration: SiengeIntegration,
  ) {}

  // MÉTODO PRINCIPAL: Roda a extração baseada na API selecionada na tela
  async executarExtracao(apiIntegrationId: number) {
    const integration = await this.prisma.apiIntegration.findUnique({
      where: { id: apiIntegrationId },
    });

    if (!integration) throw new NotFoundException('API não encontrada.');

    const nomeErp = integration.name.toUpperCase();
    const config = (integration.configuracaoExtracao as any) || {};
    let dados: any[] = [];

    if (nomeErp.includes('UAU')) {
      dados = await this.uauIntegration.buscarContasAPagar(
        integration, 
        config.idConsulta, 
        config.parametros  
      );
    } else if (nomeErp.includes('SIENGE')) {
      dados = await this.siengeIntegration.buscarContasAPagar(integration);
    } else {
      throw new BadRequestException('ERP não suportado para extração automática.');
    }

    const registros = dados.map((linha) => ({
      origem: nomeErp.includes('UAU') ? 'UAU' : 'SIENGE',
      dadosBrutos: linha,
      status: 'PENDENTE',
    }));

    await this.prisma.contaPagarStaging.createMany({ data: registros });
    
    return { message: `${registros.length} registros importados com sucesso!` };
  }

  // LISTAGEM DO STAGING
  async listarStaging() {
    return this.prisma.contaPagarStaging.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  // APROVAÇÃO DO REGISTRO (STAGING -> OFICIAL)
  async aprovarRegistro(id: number) {
    const staging = await this.prisma.contaPagarStaging.findUnique({ where: { id } });
    if (!staging) throw new NotFoundException('Registro de staging não encontrado.');

    const dados = staging.dadosBrutos as any;
    let contaOficial;

    // Transforma o JSON bruto no padrão oficial baseado na origem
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
      // Padrão Sienge
      contaOficial = {
        origem: 'SIENGE',
        chaveOrigem: String(dados.id),
        fornecedorNome: dados.creditorName || 'Fornecedor Sienge',
        fornecedorDoc: dados.creditorDocument || null,
        descricao: dados.notes || 'Sem descrição',
        valor: Number(dados.totalInvoiceAmount || 0),
        dataVencimento: new Date(dados.dueDate || new Date()),
        dataEmissao: dados.issueDate ? new Date(dados.issueDate) : null,
        status: 'A Pagar', // Sienge sempre A Pagar
        detalhesOrigem: dados,
      };
    }

    // Salva na tabela oficial e atualiza o Staging em uma transação
    await this.prisma.$transaction([
      this.prisma.contaPagar.create({ data: contaOficial }),
      this.prisma.contaPagarStaging.update({
        where: { id },
        data: { status: 'APROVADO' },
      }),
    ]);

    return { message: 'Registro aprovado e enviado para Contas a Pagar!' };
  }
}