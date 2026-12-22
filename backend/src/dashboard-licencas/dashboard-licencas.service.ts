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
      options: { 
        encrypt: true, 
        trustServerCertificate: true
      },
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
      let orderClause = 'ORDER BY id ASC';

      if (!full) {
        const lastRecord = await this.prisma.licencaUauHistorico.findFirst({
          orderBy: { codigo: 'desc' }, select: { codigo: true }
        });
        if (lastRecord) whereClause = `WHERE id > ${lastRecord.codigo}`;
      } else {
        orderClause = 'ORDER BY id DESC';
        this.logger.log('Limpando histórico antigo do banco local...');
        await this.prisma.licencaUauHistorico.deleteMany();
      }

      this.logger.log(`Buscando histórico UAU (Carga Full: ${full})...`);
      
      const result = await pool.request().query(`
        SELECT  top 100000
          id, 
          Term, 
          Log, 
          CONVERT(varchar(19), Hor, 120) as Hor_str, 
          LibLic, 
          operacao, 
          CONVERT(varchar(19), dt_carga, 120) as dt_carga_str
        FROM Ctrlic_hist ${whereClause} ${orderClause}
      `);

      const records = result.recordset.map(r => {
        const loginExtraido = r.Log ? r.Log.split('_')[0] : null;
        
        let dataHora = new Date();
        if (r.Hor_str) {
          dataHora = new Date(r.Hor_str.replace(' ', 'T') + 'Z');
        }

        let dataFim = null;
        if (r.dt_carga_str) {
          dataFim = new Date(r.dt_carga_str.replace(' ', 'T') + 'Z');
        }

        return {
          codigo: r.id, 
          estacao: r.Term || '', 
          informacao: r.Log || '',
          login: loginExtraido, 
          dataHora,
          status: r.LibLic || 0, 
          acao: r.operacao || '',
          dataFim,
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

  async getDashboardData(startDate?: string, endDate?: string) {
    const dataInicio = startDate 
      ? new Date(`${startDate}T00:00:00.000Z`) 
      : new Date(new Date().setUTCHours(0, 0, 0, 0));
      
    const dataFim = endDate 
      ? new Date(`${endDate}T23:59:59.999Z`) 
      : new Date(new Date().setUTCHours(23, 59, 59, 999));

    // 1. Achar a HORA de PICO no período
    const picoRaw: any[] = await this.prisma.$queryRaw`
      SELECT 
        to_char(date_trunc('hour', "dataHora"), 'DD/MM/YYYY') as data_pico,
        to_char(date_trunc('hour', "dataHora"), 'HH24:MI') as hora_pico, 
        COUNT(DISTINCT login)::int as qtd
      FROM "LicencaUauHistorico"
      WHERE "dataHora" >= ${dataInicio} AND "dataHora" <= ${dataFim}
      GROUP BY date_trunc('hour', "dataHora")
      ORDER BY qtd DESC
      LIMIT 1
    ` as any[];
    
    const picoUsuarios = Number(picoRaw[0]?.qtd || 0);
    const dataPicoStr = picoRaw[0]?.data_pico || '--/--/----';
    const horaPicoStr = picoRaw[0]?.hora_pico || '--:--';
    
    // Para achar os logins, precisamos do timestamp exato
    const picoTimestampRaw: any[] = await this.prisma.$queryRaw`
      SELECT date_trunc('hour', "dataHora") as hora_exata
      FROM "LicencaUauHistorico"
      WHERE "dataHora" >= ${dataInicio} AND "dataHora" <= ${dataFim}
      GROUP BY date_trunc('hour', "dataHora")
      ORDER BY COUNT(DISTINCT login) DESC
      LIMIT 1
    ` as any[];
    const horaExata = picoTimestampRaw[0]?.hora_exata || null;

    // 2. Descobrir quem estava logado nessa hora de pico
    let loginsNoPico: string[] = [];
    if (horaExata) {
      const usuariosPicoRaw: any[] = await this.prisma.$queryRaw`
        SELECT DISTINCT login FROM "LicencaUauHistorico"
        WHERE date_trunc('hour', "dataHora") = ${horaExata}
        AND login IS NOT NULL
      ` as any[];
      loginsNoPico = usuariosPicoRaw.map(u => u.login);
    }

    // 3. Contar quantos do NEO estavam nesse pico
    const neoNoPicoRaw = await this.prisma.licencaUauUsuario.count({
      where: { login: { in: loginsNoPico }, grupoCod: { in: this.gruposNeo } }
    });

    const percentualNeo = picoUsuarios > 0 ? (neoNoPicoRaw / picoUsuarios) * 100 : 0;

    // 4. Sienge do período filtrado
    const siengeAcessosDiaRaw: any[] = await this.prisma.$queryRaw`
      SELECT COUNT(DISTINCT login)::int as total FROM "LicencaSiengeAcesso"
      WHERE "dataAcesso" >= ${dataInicio} AND "dataAcesso" <= ${dataFim}
    ` as any[];
    const siengePicoDia = Number(siengeAcessosDiaRaw[0]?.total || 0);

    const siengeNeoRaw: any[] = await this.prisma.$queryRaw`
      SELECT COUNT(DISTINCT login)::int as total FROM "LicencaSiengeAcesso"
      WHERE "dataAcesso" >= ${dataInicio} AND "dataAcesso" <= ${dataFim}
      AND (UPPER(nome) LIKE 'NEO-%' OR UPPER(nome) LIKE 'TRINUS-%')
    ` as any[];
    const siengeNeo = Number(siengeNeoRaw[0]?.total || 0);

    // 5. Gráficos
    const acessosPorDiaUauRaw: any[] = await this.prisma.$queryRaw`
      SELECT 
        to_char("dataHora", 'YYYY-MM-DD') as dia, 
        COUNT(DISTINCT login)::int as total 
      FROM "LicencaUauHistorico" 
      WHERE "dataHora" >= ${dataInicio} AND "dataHora" <= ${dataFim}
      GROUP BY to_char("dataHora", 'YYYY-MM-DD') 
      ORDER BY dia ASC
    ` as any[];

    // Força o PostgreSQL a gerar as 24 horas, preenchendo com 0 caso não haja dados
    const acessosPorHoraUauRaw: any[] = await this.prisma.$queryRaw`
      SELECT 
        h.hora,
        COALESCE((
          SELECT COUNT(DISTINCT login)::int 
          FROM "LicencaUauHistorico" 
          WHERE EXTRACT(HOUR FROM "dataHora") = h.hora
          AND "dataHora" >= ${dataInicio} AND "dataHora" <= ${dataFim}
        ), 0) as total
      FROM generate_series(0, 23) AS h(hora)
      ORDER BY h.hora ASC
    ` as any[];

    const acessosPorDiaUau = acessosPorDiaUauRaw.map(item => ({ 
      dia: item.dia, 
      total: Number(item.total) 
    }));
    
    const acessosPorHoraUau = acessosPorHoraUauRaw.map(item => ({ 
      hora: Number(item.hora), 
      total: Number(item.total) 
    }));

    return {
      picoUsuarios, 
      dataPico: dataPicoStr, 
      horaPico: horaPicoStr, 
      neoNoPicoRaw, 
      percentualNeo,
      siengePicoDia, 
      siengeNeo,
      acessosPorDiaUau, 
      acessosPorHoraUau,
    };
  }
}