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
    // Passa o ID e os parâmetros recebidos do Frontend
    const dados = await this.uauIntegration.buscarContasAPagar(dto.idConsulta, dto.parametros);
    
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

    // Adicione dentro do ExtracaoService:
  async aprovarRegistro(id: number) {
    const staging = await this.prisma.contaPagarStaging.findUnique({ where: { id } });
    if (!staging) throw new Error('Registro não encontrado.');

    const dados = staging.dadosBrutos as any;
    let contaOficial;

    // MÁGICA: Transforma o JSON bruto no padrão oficial baseado na origem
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

    // Salva na tabela oficial e atualiza o Staging
    await this.prisma.$transaction([
      this.prisma.contaPagar.create({ data: contaOficial }),
      this.prisma.contaPagarStaging.update({
        where: { id },
        data: { status: 'APROVADO' },
      }),
    ]);

    return { message: 'Registro aprovado e enviado para Contas a Pagar!' };
  }
  
  // Adicione dentro do ExtracaoService:
   async executarExtracao(apiIntegrationId: number) {
    // 1. Busca a integração no banco para saber se é UAU ou Sienge
    const integration = await this.prisma.apiIntegration.findUnique({
      where: { id: apiIntegrationId },
    });

    if (!integration) throw new NotFoundException('API não encontrada.');

    // 2. Descobre qual Adapter usar baseado no nome da API cadastrada
    const nomeErp = integration.name.toUpperCase();
    let dados: any[] = [];

    if (nomeErp.includes('UAU')) {
      // Passa a config salva no banco
      const config = integration.configuracaoExtracao as any;
      dados = await this.uauIntegration.buscarContasAPagar(config?.idConsulta, config?.parametros);
    } else if (nomeErp.includes('SIENGE')) {
      dados = await this.siengeIntegration.buscarContasAPagar();
    } else {
      throw new BadRequestException('ERP não suportado para extração automática.');
    }

    // 3. Salva no Staging
    const registros = dados.map((linha) => ({
      origem: nomeErp.includes('UAU') ? 'UAU' : 'SIENGE',
      dadosBrutos: linha,
      status: 'PENDENTE',
    }));

    await this.prisma.contaPagarStaging.createMany({ data: registros });

    return { message: `${registros.length} registros importados com sucesso!` };
  }
}
