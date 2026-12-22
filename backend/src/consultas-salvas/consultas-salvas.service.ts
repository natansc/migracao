import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateConsultaSalvaDto } from './dto/create-consulta-salva.dto';
import { UpdateConsultaSalvaDto } from './dto/update-consulta-salva.dto';
import { QueryConsultaSalvaDto } from './dto/query-consulta-salva.dto';

@Injectable()
export class ConsultasSalvasService {
  private readonly logger = new Logger(ConsultasSalvasService.name);

  constructor(private readonly db: PrismaService) {}

  async create(dto: CreateConsultaSalvaDto) {
    const existing = await this.db.consultaSalva.findFirst({
      where: { nome: dto.nome, apiIntegrationId: dto.apiIntegrationId },
    });
    if (existing) {
      throw new ConflictException(
        `JÃ¡ existe uma consulta salva com o nome "${dto.nome}" para esta integraÃ§Ã£o.`,
      );
    }

    const record = await this.db.consultaSalva.create({
      data: {
        nome: dto.nome,
        apiIntegrationId: dto.apiIntegrationId,
        entidade: dto.entidade,
        idConsulta: dto.idConsulta ?? null,
        parametros: (dto.parametros ?? undefined) as any,
        descricao: dto.descricao ?? null,
      },
      include: { apiIntegration: { select: { id: true, name: true, tipoErp: true } } },
    });

    this.logger.log(`Consulta salva criada: ${record.id} - ${record.nome}`);
    return record;
  }

  async findAll(query: QueryConsultaSalvaDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (query.search) {
      where.OR = [
        { nome: { contains: query.search, mode: 'insensitive' } },
        { descricao: { contains: query.search, mode: 'insensitive' } },
        { entidade: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.apiIntegrationId) {
      where.apiIntegrationId = query.apiIntegrationId;
    }
    if (query.entidade) {
      where.entidade = { contains: query.entidade, mode: 'insensitive' };
    }

    const [data, total] = await Promise.all([
      this.db.consultaSalva.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ apiIntegrationId: 'asc' }, { nome: 'asc' }],
        include: { apiIntegration: { select: { id: true, name: true, tipoErp: true } } },
      }),
      this.db.consultaSalva.count({ where }),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: number) {
    const record = await this.db.consultaSalva.findUnique({
      where: { id },
      include: { apiIntegration: { select: { id: true, name: true, tipoErp: true } } },
    });
    if (!record) throw new NotFoundException(`Consulta salva ${id} nÃ£o encontrada.`);
    return record;
  }

  async update(id: number, dto: UpdateConsultaSalvaDto) {
    await this.findOne(id);

    if (dto.nome !== undefined && dto.apiIntegrationId !== undefined) {
      const conflict = await this.db.consultaSalva.findFirst({
        where: { nome: dto.nome, apiIntegrationId: dto.apiIntegrationId, NOT: { id } },
      });
      if (conflict) {
        throw new ConflictException(
          `JÃ¡ existe uma consulta com o nome "${dto.nome}" para esta integraÃ§Ã£o.`,
        );
      }
    }

    return this.db.consultaSalva.update({
      where: { id },
      data: {
        ...(dto.nome !== undefined && { nome: dto.nome }),
        ...(dto.apiIntegrationId !== undefined && { apiIntegrationId: dto.apiIntegrationId }),
        ...(dto.entidade !== undefined && { entidade: dto.entidade }),
        ...(dto.idConsulta !== undefined && { idConsulta: dto.idConsulta }),
        ...(dto.parametros !== undefined && { parametros: dto.parametros as any }),
        ...(dto.descricao !== undefined && { descricao: dto.descricao }),
      },
      include: { apiIntegration: { select: { id: true, name: true, tipoErp: true } } },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.db.consultaSalva.delete({ where: { id } });
    this.logger.log(`Consulta salva ${id} excluÃ­da.`);
    return { message: 'Consulta salva excluÃ­da com sucesso.' };
  }
}

