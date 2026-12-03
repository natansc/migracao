import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { CreateApiIntegrationDto } from './dto/create-api-integration.dto';
import { UpdateApiIntegrationDto } from './dto/update-api-integration.dto';
import { QueryApiIntegrationDto } from './dto/query-api-integration.dto';

@Injectable()
export class ApiIntegrationsService {
  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
  ) {}

  private sanitize(integration: any) {
    if (!integration) return null;
    const { password, token, users, ...rest } = integration;
    return {
      ...rest,
      users: users?.map((u: any) => ({ id: u.user.id, username: u.user.username, email: u.user.email })) || [],
    };
  }

  async create(dto: CreateApiIntegrationDto, currentUser: any) {
   const existing = await this.prisma.apiIntegration.findFirst({ where: { name: dto.name } });

    if (existing) throw new ConflictException('Já existe uma integração com esse nome');

    const encryptedPassword = this.crypto.encrypt(dto.password);
    const encryptedToken = dto.token ? this.crypto.encrypt(dto.token) : '';

    const integration = await this.prisma.apiIntegration.create({
      data: {
        name: dto.name,
        description: dto.description || '', // Prisma exige string
        host: dto.host,
        username: dto.username,
        password: encryptedPassword,
        token: encryptedToken, // Prisma exige string
        lastModifiedBy: currentUser?.username || 'system',
        users: dto.userIds?.length
          ? { 
              create: dto.userIds.map((id: any) => ({ 
                user: { connect: { id: Number(id) } } // Resolve o erro de relação do Prisma
              })) 
            }
          : undefined,
      },
      include: { users: { include: { user: true } } },
    });

    return this.sanitize(integration);
  }

  async findAll(query: QueryApiIntegrationDto) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const { search, userId } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (userId) {
      where.users = { some: { userId: Number(userId) } };
    }

    const [total, data] = await Promise.all([
      this.prisma.apiIntegration.count({ where }),
      this.prisma.apiIntegration.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: { users: { include: { user: true } } },
      }),
    ]);

    return {
      data: data.map((item) => this.sanitize(item)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: number) {
    const integration = await this.prisma.apiIntegration.findUnique({
      where: { id },
      include: { users: { include: { user: true } } },
    });
    if (!integration) throw new NotFoundException('Integração não encontrada');
    return this.sanitize(integration);
  }

  async update(id: number, dto: UpdateApiIntegrationDto, currentUser: any) {
    await this.findOne(id);

    const data: any = { ...dto, lastModifiedBy: currentUser?.username || 'system' };
    
    if (dto.password) data.password = this.crypto.encrypt(dto.password);
    if (dto.token) data.token = this.crypto.encrypt(dto.token);

    const updated = await this.prisma.apiIntegration.update({
      where: { id },
      data,
      include: { users: { include: { user: true } } },
    });

    return this.sanitize(updated);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.apiIntegration.delete({ where: { id } });
    return { message: 'Integração removida com sucesso' };
  }

  async associateUsers(id: number, userIds: number[]) {
    await this.findOne(id);

    await this.prisma.$transaction([
      this.prisma.apiIntegrationUser.deleteMany({ where: { apiIntegrationId: id } }),
      this.prisma.apiIntegrationUser.createMany({
        data: userIds.map((userId) => ({ apiIntegrationId: id, userId: Number(userId) })),
      }),
    ]);

    return this.findOne(id);
  }
}