import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import * as XLSX from 'xlsx';
import { PrismaService } from '../database/prisma.service';
import { UauAnexoIntegration } from './integrations/uau-anexo.integration';
import { SiengeAnexoIntegration } from './integrations/sienge-anexo.integration';
import { CreateLoteVinculoAnexoDto } from './dto/create-lote-vinculo-anexo.dto';
import { ExtrairAnexosDto } from './dto/extrair-anexos.dto';
import { EnviarLoteDto } from './dto/enviar-lote.dto';
import { CreateVinculoAnexoDepara } from './dto/create-depara.dto';
import { UpdateVinculoAnexoDepara } from './dto/update-depara.dto';
import { QueryVinculoAnexoDto } from './dto/query-vinculo-anexo.dto';

@Injectable()
export class VinculoAnexoService {
  private readonly logger = new Logger(VinculoAnexoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly uau: UauAnexoIntegration,
    private readonly sienge: SiengeAnexoIntegration,
  ) {}

  // --------------- log helper ---------------
  private async salvarLog(
    nivel: 'INFO' | 'WARN' | 'ERROR',
    mensagem: string,
    opts?: { loteId?: string; vinculoAnexoId?: number; detalhes?: unknown },
  ) {
    try {
      await this.prisma.vinculoAnexoLog.create({
        data: {
          nivel,
          mensagem,
          loteId: opts?.loteId,
          vinculoAnexoId: opts?.vinculoAnexoId,
          detalhes: opts?.detalhes !== undefined ? (opts.detalhes as any) : undefined,
        },
      });
    } catch (e) {
      this.logger.warn('Falha ao salvar log no banco: ' + (e as Error).message);
    }
    this.logger[nivel === 'ERROR' ? 'error' : nivel === 'WARN' ? 'warn' : 'log'](mensagem);
  }

  // --------------- tipo de ERP a partir do cadastro ---------------
  private tipoErp(config: any): 'UAU' | 'SIENGE' {
    const tipo = (config.tipoErp as string | undefined)?.toUpperCase();
    if (tipo === 'UAU' || tipo === 'SIENGE') return tipo;
    return config.name?.toUpperCase().includes('UAU') ? 'UAU' : 'SIENGE';
  }

  // ==================== LOTES ====================

  async criarLote(dto: CreateLoteVinculoAnexoDto) {
    const lote = await this.prisma.vinculoAnexoLote.create({ data: dto });
    await this.salvarLog('INFO', `Lote criado: origem=${dto.origem} destino=${dto.destino}`, { loteId: lote.id });
    return lote;
  }

  async listarLotes(query: QueryVinculoAnexoDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.origem) where.origem = query.origem;
    if (query.destino) where.destino = query.destino;

    const [total, data] = await Promise.all([
      this.prisma.vinculoAnexoLote.count({ where }),
      this.prisma.vinculoAnexoLote.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async buscarLote(id: string) {
    const lote = await this.prisma.vinculoAnexoLote.findUnique({ where: { id } });
    if (!lote) throw new NotFoundException('Lote não encontrado.');
    return lote;
  }

  async deletarLote(id: string) {
    await this.buscarLote(id);
    await this.prisma.vinculoAnexoLote.delete({ where: { id } });
    return { message: 'Lote excluído com sucesso.' };
  }

  async listarRegistrosDoLote(loteId: string, query: QueryVinculoAnexoDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;
    const where: any = { loteId };
    if (query.status) where.status = query.status;

    const [total, data] = await Promise.all([
      this.prisma.vinculoAnexo.count({ where }),
      this.prisma.vinculoAnexo.findMany({ where, skip, take: limit, orderBy: { createdAt: 'asc' } }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async listarLogsDoLote(loteId: string) {
    return this.prisma.vinculoAnexoLog.findMany({
      where: { loteId },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ==================== EXTRAÇÃO ====================

  async extrairAnexos(dto: ExtrairAnexosDto) {
    const [configOrigem, configDestino] = await Promise.all([
      this.prisma.apiIntegration.findUnique({ where: { id: dto.apiIntegrationOrigemId } }),
      this.prisma.apiIntegration.findUnique({ where: { id: dto.apiIntegrationDestinoId } }),
    ]);
    if (!configOrigem) throw new NotFoundException('Integração de origem não encontrada.');
    if (!configDestino) throw new NotFoundException('Integração de destino não encontrada.');

    const origemTipo = this.tipoErp(configOrigem);
    const destinoTipo = this.tipoErp(configDestino);

    const lote = await this.prisma.vinculoAnexoLote.create({
      data: {
        origem: origemTipo,
        destino: destinoTipo,
        apiIntegrationOrigemId: dto.apiIntegrationOrigemId,
        apiIntegrationDestinoId: dto.apiIntegrationDestinoId,
        status: 'PROCESSANDO',
      },
    });

    await this.salvarLog('INFO', `Extração iniciada: ${origemTipo}→${destinoTipo} entidade=${dto.entidade}`, { loteId: lote.id });

    try {
      let registros: any[] = [];

      if (origemTipo === 'UAU') {
        registros = await this.uau.consultarAnexos(
          configOrigem,
          dto.idConsulta ?? '0',
          (dto.parametros ?? {}) as Record<string, unknown>,
        );
      } else {
        const billIds: number[] = (dto.parametros as any)?.billIds ?? [];
        if (!billIds.length) throw new BadRequestException('Para origem Sienge informe parametros.billIds.');
        for (const billId of billIds) {
          const anexos = await this.sienge.buscarAnexos(configOrigem, billId);
          registros.push(...anexos.map((a: any) => ({ ...a, _billId: billId })));
        }
      }

      if (registros.length > 0) {
        const vinculosData = registros.map((row: any) => ({
          loteId: lote.id,
          origem: origemTipo,
          destino: destinoTipo,
          entidade: dto.entidade,
          chaveOrigem: origemTipo === 'UAU'
            ? String(row.Identificador_arq ?? row.Num_arq ?? '')
            : String(row.id ?? row._billId ?? ''),
          nomeArquivo: origemTipo === 'UAU'
            ? (String(row.Caminho_arq ?? '').split('\\').pop() ?? null)
            : (row.fileName ?? row.name ?? null),
          tagOrigem: row,
          status: 'PENDENTE',
        }));
        await this.prisma.vinculoAnexo.createMany({ data: vinculosData });
      }

      const loteAtualizado = await this.prisma.vinculoAnexoLote.update({
        where: { id: lote.id },
        data: { totalRegistros: registros.length, status: 'AGUARDANDO_ANALISE' },
      });

      await this.salvarLog('INFO', `Extração concluída: ${registros.length} registros`, { loteId: lote.id });
      return { message: `${registros.length} anexos importados para staging.`, lote: loteAtualizado };
    } catch (err) {
      await this.prisma.vinculoAnexoLote.update({ where: { id: lote.id }, data: { status: 'ERRO' } });
      await this.salvarLog('ERROR', `Erro na extração: ${(err as Error).message}`, { loteId: lote.id });
      throw err;
    }
  }

  // ==================== IMPORTAÇÃO EXCEL ====================

  async importarExcel(file: any, dto: { destino: string; apiIntegrationDestinoId?: number; entidade: string }) {
    if (!file) throw new BadRequestException('Arquivo não enviado.');

    const workbook = XLSX.read(file.buffer, { type: 'buffer', cellDates: true });
    const sheetName = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json<any>(workbook.Sheets[sheetName], { defval: null });

    if (!rows.length) throw new BadRequestException('Planilha vazia ou sem dados.');

    const lote = await this.prisma.vinculoAnexoLote.create({
      data: {
        origem: 'EXCEL',
        destino: dto.destino,
        apiIntegrationDestinoId: dto.apiIntegrationDestinoId,
        status: 'AGUARDANDO_ANALISE',
        totalRegistros: rows.length,
      },
    });

    await this.salvarLog('INFO', `Import Excel: ${rows.length} linhas lidas, destino=${dto.destino}`, { loteId: lote.id });

    const vinculosData = rows.map((row: any) => ({
      loteId: lote.id,
      origem: 'EXCEL',
      destino: dto.destino,
      entidade: dto.entidade,
      chaveOrigem: String(row.Identificador_arq ?? row.chaveOrigem ?? row.id ?? ''),
      nomeArquivo: row.Caminho_arq
        ? (String(row.Caminho_arq ?? '').split('\\').pop() ?? null)
        : (row.NomeArquivo ?? null),
      tagOrigem: row,
      status: 'PENDENTE',
    }));

    await this.prisma.vinculoAnexo.createMany({ data: vinculosData });
    return { message: `${rows.length} registros importados da planilha.`, loteId: lote.id };
  }

  // ==================== APLICAR DE-PARA ====================

  async aplicarDepara(loteId: string) {
    const lote = await this.buscarLote(loteId);

    const registros = await this.prisma.vinculoAnexo.findMany({
      where: { loteId, status: { in: ['PENDENTE', 'AGUARDANDO_ANALISE'] } },
    });

    if (!registros.length) {
      return { message: 'Nenhum registro pendente encontrado no lote.', aplicados: 0 };
    }

    // carrega todos os deparas para a combinação origem→destino deste lote
    const deparas = await this.prisma.vinculoAnexoDepara.findMany({
      where: { origem: lote.origem, destino: lote.destino },
    });

    if (!deparas.length) {
      await this.salvarLog('WARN', `Nenhum depara cadastrado para ${lote.origem}→${lote.destino}.`, { loteId });
      return { message: 'Nenhum depara cadastrado para esta combinação origem→destino.', aplicados: 0 };
    }

    // agrupa deparas por entidade+campo para acesso rápido
    // mapa: `${entidade}|${campo}|${valorOrigem}` → valorDestino
    const mapaDepara = new Map<string, string>();
    for (const d of deparas) {
      mapaDepara.set(`${d.entidade}|${d.campo}|${d.valorOrigem}`, d.valorDestino);
      // também sem entidade (curinga) para deparas que valem para qualquer entidade
      mapaDepara.set(`*|${d.campo}|${d.valorOrigem}`, d.valorDestino);
    }

    let aplicados = 0;
    for (const reg of registros) {
      const tagOrigem = (reg.tagOrigem ?? {}) as Record<string, unknown>;
      const tagDestino: Record<string, unknown> = { ...tagOrigem };

      for (const [campo, valorOrigem] of Object.entries(tagOrigem)) {
        const chave = `${reg.entidade}|${campo}|${String(valorOrigem)}`;
        const chaveCuringa = `*|${campo}|${String(valorOrigem)}`;
        const valorDestino = mapaDepara.get(chave) ?? mapaDepara.get(chaveCuringa);
        if (valorDestino !== undefined) {
          tagDestino[campo] = valorDestino;
        }
      }

      await this.prisma.vinculoAnexo.update({
        where: { id: reg.id },
        data: { tagDestino: tagDestino as any, status: 'AGUARDANDO_ANALISE' },
      });
      aplicados++;
    }

    await this.prisma.vinculoAnexoLote.update({
      where: { id: loteId },
      data: { status: 'AGUARDANDO_ENVIO' },
    });

    await this.salvarLog('INFO', `De-Para aplicado em ${aplicados} registros.`, { loteId });
    return { message: `De-Para aplicado em ${aplicados} registros.`, aplicados };
  }

  // ==================== ENVIAR LOTE ====================

  async enviarLote(loteId: string, dto: EnviarLoteDto) {
    const lote = await this.buscarLote(loteId);

    const [configOrigem, configDestino] = await Promise.all([
      this.prisma.apiIntegration.findUnique({ where: { id: dto.apiIntegrationOrigemId } }),
      this.prisma.apiIntegration.findUnique({ where: { id: dto.apiIntegrationDestinoId } }),
    ]);
    if (!configOrigem) throw new NotFoundException('Integração de origem não encontrada.');
    if (!configDestino) throw new NotFoundException('Integração de destino não encontrada.');

    const registros = await this.prisma.vinculoAnexo.findMany({
      where: { loteId, status: { in: ['PENDENTE', 'AGUARDANDO_ANALISE'] } },
    });

    if (!registros.length) {
      return { message: 'Nenhum registro pendente para envio.', enviados: 0, erros: 0 };
    }

    await this.prisma.vinculoAnexoLote.update({
      where: { id: loteId },
      data: { status: 'PROCESSANDO' },
    });
    await this.salvarLog('INFO', `Envio iniciado: ${registros.length} registros, ${lote.origem}→${lote.destino}`, { loteId });

    let enviados = 0;
    let erros = 0;

    for (const reg of registros) {
      const tagOrigem = (reg.tagOrigem ?? {}) as Record<string, unknown>;
      const tagDestino = (reg.tagDestino ?? tagOrigem) as Record<string, unknown>;

      try {
        // ── 1. Download do arquivo na origem ──────────────────────────────
        let arquivoBase64 = '';
        let nomeArquivo = reg.nomeArquivo ?? 'arquivo';
        let extensao = reg.extensao ?? '';

        if (lote.origem === 'UAU') {
          const numArq = Number(tagOrigem['Num_arq'] ?? 0);
          if (!numArq) throw new BadRequestException(`Num_arq ausente no registro ${reg.id}.`);
          arquivoBase64 = await this.uau.baixarArquivo(configOrigem, numArq);
        } else if (lote.origem === 'SIENGE') {
          const billId = Number(tagOrigem['_billId'] ?? tagOrigem['billId'] ?? 0);
          const attachmentId = Number(tagOrigem['id'] ?? tagOrigem['attachmentId'] ?? 0);
          if (!billId || !attachmentId) throw new BadRequestException(`billId/attachmentId ausente no registro ${reg.id}.`);
          const buffer = await this.sienge.baixarAnexo(configOrigem, billId, attachmentId);
          arquivoBase64 = buffer.toString('base64');
        } else {
          // EXCEL como origem: o arquivo precisa já ter sido fornecido externamente
          // tagOrigem pode conter ArquivoBase64 diretamente
          arquivoBase64 = String(tagOrigem['ArquivoBase64'] ?? tagOrigem['arquivoBase64'] ?? '');
          if (!arquivoBase64) throw new BadRequestException(`Registro ${reg.id} (origem EXCEL) não possui ArquivoBase64.`);
        }

        // extrai extensão do nome se não tiver
        if (!extensao && nomeArquivo.includes('.')) {
          extensao = nomeArquivo.split('.').pop() ?? '';
        }

        // ── 2. Upload no destino ──────────────────────────────────────────
        if (lote.destino === 'UAU') {
          const payload = {
            Identificador_arq: String(tagDestino['Identificador_arq'] ?? tagOrigem['Identificador_arq'] ?? reg.chaveOrigem),
            Empresa_arq: String(tagDestino['Empresa_arq'] ?? tagOrigem['Empresa_arq'] ?? ''),
            Caminho_arq: String(tagDestino['Caminho_arq'] ?? tagOrigem['Caminho_arq'] ?? '\\'),
            UsrCad_arq: String(tagDestino['UsrCad_arq'] ?? tagOrigem['UsrCad_arq'] ?? ''),
            NomeArquivo: nomeArquivo,
            Extensao: extensao,
            ArquivoBase64: arquivoBase64,
          };
          await this.uau.enviarArquivo(configDestino, payload);
        } else {
          // SIENGE
          const billIdDestino = Number(tagDestino['billId'] ?? tagDestino['_billId'] ?? tagOrigem['_billId'] ?? 0);
          if (!billIdDestino) throw new BadRequestException(`billId de destino ausente no registro ${reg.id}.`);
          await this.sienge.enviarAnexo(configDestino, billIdDestino, {
            fileName: nomeArquivo,
            fileContentBase64: arquivoBase64,
          });
        }

        await this.prisma.vinculoAnexo.update({
          where: { id: reg.id },
          data: { status: 'ENVIADO', erroMsg: null },
        });
        await this.salvarLog('INFO', `Registro ${reg.id} enviado com sucesso.`, { loteId, vinculoAnexoId: reg.id });
        enviados++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido';
        await this.prisma.vinculoAnexo.update({
          where: { id: reg.id },
          data: { status: 'ERRO', erroMsg: msg },
        });
        await this.salvarLog('ERROR', `Registro ${reg.id} falhou: ${msg}`, { loteId, vinculoAnexoId: reg.id });
        erros++;
      }
    }

    const statusFinal = erros === 0 ? 'CONCLUIDO' : enviados === 0 ? 'ERRO' : 'CONCLUIDO_COM_ERROS';
    await this.prisma.vinculoAnexoLote.update({
      where: { id: loteId },
      data: { status: statusFinal, processados: enviados, erros },
    });

    await this.salvarLog(
      erros > 0 ? 'WARN' : 'INFO',
      `Envio concluído: ${enviados} enviados, ${erros} erros.`,
      { loteId },
    );

    return { message: `Envio concluído: ${enviados} enviados, ${erros} erros.`, enviados, erros, status: statusFinal };
  }

  // ==================== DEPARA ====================

  async criarDepara(dto: CreateVinculoAnexoDepara) {
    try {
      return await this.prisma.vinculoAnexoDepara.create({ data: dto });
    } catch (e: any) {
      if (e.code === 'P2002') throw new ConflictException('Já existe um depara com esses valores.');
      throw e;
    }
  }

  async listarDepara(query: { entidade?: string; origem?: string; destino?: string; campo?: string }) {
    const where: any = {};
    if (query.entidade) where.entidade = query.entidade;
    if (query.origem) where.origem = query.origem;
    if (query.destino) where.destino = query.destino;
    if (query.campo) where.campo = query.campo;
    return this.prisma.vinculoAnexoDepara.findMany({ where, orderBy: [{ entidade: 'asc' }, { campo: 'asc' }] });
  }

  async atualizarDepara(id: number, dto: UpdateVinculoAnexoDepara) {
    const existing = await this.prisma.vinculoAnexoDepara.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Depara não encontrado.');
    return this.prisma.vinculoAnexoDepara.update({ where: { id }, data: dto });
  }

  async excluirDepara(id: number) {
    const existing = await this.prisma.vinculoAnexoDepara.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Depara não encontrado.');
    await this.prisma.vinculoAnexoDepara.delete({ where: { id } });
    return { message: 'Depara excluído com sucesso.' };
  }
}
