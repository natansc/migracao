import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import * as sql from 'mssql';
import * as XLSX from 'xlsx';

@Injectable()
export class DashboardLicencasService {
  private readonly logger = new Logger(DashboardLicencasService.name);

  private readonly gruposNeo = [
    "TRICF", "TRIAM", "TRICY", "TRICE", "TRIDA", "TRICH", 
    "NEOH", "NEOF", "NEOAU", "NEOUL", "NECON", "NEOMI", 
    "BLUE", "BLUCO", "NEO"
  ];

  constructor(private prisma: PrismaService) {}

  private getSqlConfig(databaseName: string): sql.config {
    return {
      server: process.env.UAU_DB_SERVER || 'tpuau-extract.servmaisadm.com.br',
      user: process.env.UAU_DB_USER || 'natan.souza',
      password: process.env.UAU_DB_PASSWORD || 'Nkil+o_x]9G7|\\u vh&__4v+w',
      database: databaseName, 
      options: { encrypt: true, trustServerCertificate: true },
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
    };
  }

  async syncUsuariosUau() {
    try {
      this.logger.log('Conectando ao SQL Server (DB_UAU_EXCEL) para buscar usuários ATIVOS...');
      const dbName = process.env.UAU_DB_EXCEL || 'DB_UAU_EXCEL';
      const pool = await sql.connect(this.getSqlConfig(dbName));
      
      const result = await pool.request().query(`
        SELECT 
          LTRIM(RTRIM(u.login_usr)) as login_usr,
          u.nome_usr,
          COALESCE(g.descr_cad, 'Grupo não Informado') as descr_cad,
          g.cod_cad
        FROM usuarios u
        LEFT JOIN gruposdeusuario g ON g.cod_cad = u.grupo_usr
        WHERE u.status_usr = 0
      `);

      await this.prisma.licencaUauUsuario.deleteMany();

      for (const row of result.recordset) {
        const grupoCodStr = row.cod_cad !== null && row.cod_cad !== undefined ? String(row.cod_cad) : null;
        await this.prisma.licencaUauUsuario.upsert({
          where: { login: row.login_usr },
          update: { nome: row.nome_usr, grupoDesc: row.descr_cad, grupoCod: grupoCodStr },
          create: { login: row.login_usr, nome: row.nome_usr, grupoDesc: row.descr_cad, grupoCod: grupoCodStr },
        });
      }
      await pool.close();
      return { message: `${result.recordset.length} usuários ativos do UAU sincronizados.` };
    } catch (error: any) {
      this.logger.error('Erro ao sincronizar usuários do UAU', error.message);
      throw new BadRequestException(`Falha ao buscar usuários no UAU: ${error.message}`);
    }
  }

  async syncHistoricoUau(full: boolean = false) {
    try {
      const dbName = process.env.UAU_DB_AUDIT || 'DB_AUDIT_UAU';
      const pool = await sql.connect(this.getSqlConfig(dbName));
      
      let whereClause = '';
      if (!full) {
        const lastRecord = await this.prisma.licencaUauHistorico.findFirst({
          orderBy: { codigo: 'desc' }, select: { codigo: true }
        });
        if (lastRecord) whereClause = `WHERE id > ${lastRecord.codigo}`;
      }

      this.logger.log(`Buscando histórico UAU (Carga Full: ${full})...`);
      
      const result = await pool.request().query(`
        SELECT TOP 10000 id, Term, Log, Hor, LibLic, operacao, dt_carga
        FROM Ctrlic_hist ${whereClause} ORDER BY id ASC
      `);

      const records = result.recordset.map(r => {
        const loginExtraido = r.Log ? r.Log.split('_')[0] : null;
        return {
          codigo: r.id, estacao: r.Term || '', informacao: r.Log || '',
          login: loginExtraido, dataHora: r.Hor ? new Date(r.Hor) : new Date(),
          status: r.LibLic || 0, acao: r.operacao || '',
          dataFim: r.dt_carga ? new Date(r.dt_carga) : null,
        };
      });

      if (records.length > 0) {
        await this.prisma.licencaUauHistorico.createMany({ data: records, skipDuplicates: true });
      }
      await pool.close();
      return { message: `${records.length} registros de histórico importados.` };
    } catch (error: any) {
      this.logger.error('Erro ao sincronizar histórico do UAU', error.message);
      throw new BadRequestException(`Falha ao buscar histórico no UAU: ${error.message}`);
    }
  }

  async syncSiengeExcel(file: any) {
    if (!file) throw new BadRequestException('Nenhum arquivo enviado.');
    try {
      const workbook = XLSX.read(file.buffer, { type: 'buffer', cellDates: true });
      const worksheet = workbook.Sheets['CONTROLE DE USUARIO'];
      if (!worksheet) throw new BadRequestException(`A aba "CONTROLE DE USUARIO" não foi encontrada.`);

      const dados = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
      const registros = [];

      for (let i = 1; i < dados.length; i++) {
        const row = dados[i];
        if (row && row[0] && row[2]) {
          registros.push({
            login: String(row[0]).trim(), nome: String(row[1] || '').trim(),
            dataAcesso: row[2] instanceof Date ? row[2] : new Date(row[2]),
            horaAcesso: String(row[3] || '00h').trim(),
          });
        }
      }
      if (registros.length > 0) {
        await this.prisma.licencaSiengeAcesso.createMany({ data: registros, skipDuplicates: true });
      }
      return { message: `${registros.length} acessos do Sienge importados.` };
    } catch (error: any) {
      this.logger.error('Erro ao importar Excel do Sienge', error.message);
      throw new BadRequestException(error.message || 'Erro ao ler o arquivo Excel.');
    }
  }

  async getDashboardData() {
    // 1. Pega o último dia com registros
    const ultimoRegistro: any[] = await this.prisma.$queryRaw`
      SELECT MAX(DATE("dataHora")) as ultimo_dia FROM "LicencaUauHistorico"
    ` as any[];
    const dataAnalise = ultimoRegistro[0]?.ultimo_dia;

    // 2. Achar a HORA de PICO do dia (Seguindo a lógica do Power BI DAX)
    // Agrupa por HORA INTEIRA (date_trunc('hour')) e conta usuários distintos
    const picoRaw: any[] = await this.prisma.$queryRaw`
      SELECT date_trunc('hour', "dataHora") as hora_pico, COUNT(DISTINCT login) as qtd
      FROM "LicencaUauHistorico"
      WHERE DATE("dataHora") = ${dataAnalise}
      GROUP BY hora_pico
      ORDER BY qtd DESC
      LIMIT 1
    ` as any[];
    
    const picoUsuarios = Number(picoRaw[0]?.qtd || 0);
    const horaPico = picoRaw[0]?.hora_pico || null;

    // 3. Descobrir quem estava logado nessa hora de pico
    let loginsNoPico: string[] = [];
    if (horaPico) {
      const usuariosPicoRaw: any[] = await this.prisma.$queryRaw`
        SELECT DISTINCT login FROM "LicencaUauHistorico"
        WHERE date_trunc('hour', "dataHora") = ${horaPico}
        AND login IS NOT NULL
      ` as any[];
      loginsNoPico = usuariosPicoRaw.map(u => u.login);
    }

    // 4. Contar quantos do NEO estavam nesse pico
    const neoNoPicoRaw = await this.prisma.licencaUauUsuario.count({
      where: { login: { in: loginsNoPico }, grupoCod: { in: this.gruposNeo } }
    });

    const percentualNeo = picoUsuarios > 0 ? (neoNoPicoRaw / picoUsuarios) * 100 : 0;

    // 5. Sienge: Pico de acessos do último dia importado
    const siengeUltimoDia: any[] = await this.prisma.$queryRaw`
      SELECT MAX(DATE("dataAcesso")) as ultimo_dia FROM "LicencaSiengeAcesso"
    ` as any[];
    const dataSienge = siengeUltimoDia[0]?.ultimo_dia;
    
    const siengeAcessosDiaRaw: any[] = await this.prisma.$queryRaw`
      SELECT COUNT(DISTINCT login) as total FROM "LicencaSiengeAcesso"
      WHERE DATE("dataAcesso") = ${dataSienge}
    ` as any[];
    const siengePicoDia = Number(siengeAcessosDiaRaw[0]?.total || 0);

    const siengeNeoRaw: any[] = await this.prisma.$queryRaw`
      SELECT COUNT(DISTINCT login) as total FROM "LicencaSiengeAcesso"
      WHERE DATE("dataAcesso") = ${dataSienge}
      AND (UPPER(nome) LIKE 'NEO-%' OR UPPER(nome) LIKE 'TRINUS-%')
    ` as any[];
    const siengeNeo = Number(siengeNeoRaw[0]?.total || 0);

    // 6. Gráficos de linha do tempo
    const acessosPorDiaUauRaw: any[] = await this.prisma.$queryRaw`
      SELECT DATE("dataHora") as dia, COUNT(DISTINCT login) as total 
      FROM "LicencaUauHistorico" GROUP BY DATE("dataHora") ORDER BY dia ASC LIMIT 15
    ` as any[];

    const acessosPorHoraUauRaw: any[] = await this.prisma.$queryRaw`
      SELECT EXTRACT(HOUR FROM "dataHora") as hora, COUNT(DISTINCT login) as total 
      FROM "LicencaUauHistorico" 
      WHERE DATE("dataHora") = ${dataAnalise}
      GROUP BY EXTRACT(HOUR FROM "dataHora") ORDER BY hora ASC
    ` as any[];

    const acessosPorDiaUau = acessosPorDiaUauRaw.map(item => ({ ...item, total: Number(item.total) }));
    const acessosPorHoraUau = acessosPorHoraUauRaw.map(item => ({ ...item, total: Number(item.total) }));

    return {
      picoUsuarios, horaPico, neoNoPicoRaw, percentualNeo,
      siengePicoDia, siengeNeo, dataAnalise,
      acessosPorDiaUau, acessosPorHoraUau,
    };
  }
}