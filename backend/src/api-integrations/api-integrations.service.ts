import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { CreateApiIntegrationDto } from './dto/create-api-integration.dto';
import { UpdateApiIntegrationDto } from './dto/update-api-integration.dto';
import { QueryApiIntegrationDto } from './dto/query-api-integration.dto';
import { AssociateUsersDto } from './dto/associate-users.dto';

export interface SanitizedApiIntegration {
  id: number;
  name: string;
  description: string | null;
  host: string;
  username: string;
  lastModifiedBy: string;
  createdAt: Date;
  updatedAt: Date;
  users: Array<{
    id: number;
    username: string;
    email: string | null;
  }>;
}

export interface ApiIntegrationListResponse {
  data: SanitizedApiIntegration[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class ApiIntegrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: CryptoService,
  ) {}

  private sanitize(api: {
    id: number;
    name: string;
    description: string | null;
    host: string;
    username: string;
    password: string;
    token: string;
    lastModifiedBy: string;
    createdAt: Date;
    updatedAt: Date;
    users: Array<{
      id: number;
      username: string;
      email: string | null;
      apiIntegrationId: number;
      userId: number;
    }>;
  }): SanitizedApiIntegration {
    const users = (api.users ?? [])
      .map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
      }))
      .filter(Boolean);

    return {
      id: api.id,
      name: api.name,
      description: api.description,
      host: api.host,
      username: api.username,
      lastModifiedBy: api.lastModifiedBy,
      createdAt: api.createdAt,
      updatedAt: api.updatedAt,
      users,
    };
  }

  async create(
    data: CreateApiIntegrationDto,
  ): Promise<SanitizedApiIntegration> {
    const { userIds, ...integrationData } = data;

    const existing = await this.prisma.apiIntegration.findUnique({
      where: { name: integrationData.name },
    });

    if (existing) {
      throw new ConflictException(
        'Integration with name ' + integrationData.name + ' already exists.',
      );
    }

    const encryptedPassword =
      integrationData.password != null
        ? this.cryptoService.encrypt(integrationData.password)
        : null;

    const encryptedToken =
      integrationData.token != null ? this.cryptoService.encrypt(integrationData.token) : null;

    const apiIntegration = await this.prisma.$transaction(async (tx) => {
      const integration = await tx.apiIntegration.create({
        data: {
          ...integrationData,
          password: encryptedPassword,
          token: encryptedToken,
        },
      });

      if (userIds && userIds.length > 0) {
        const users = await tx.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true },
        });

        const validUserIds = users.map((u) => u.id);

        if (users.length !== userIds.length) {
          const notFound = userIds.filter((id) => !users.some((u) => u.id === id));
          throw new BadRequestException(
            'Users not found: ' + notFound.map((id) => id).join(', '),
          );
        }

        await tx.apiIntegrationUser.createMany({
          data: validUserIds.map((userId) => ({
            apiIntegrationId: integration.id,
            userId,
          })),
        });
      }

      return integration;
    });

    return this.sanitize(apiIntegration);
  }

  findAll(dto: QueryApiIntegrationDto): Promise<ApiIntegrationListResponse> {
    const page = dto.page;
    const limit = dto.limit;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (dto.search) {
      where.OR = [
        { name: { contains: dto.search, mode: 'insensitive' } },
        { description: { contains: dto.search, mode: 'insensitive' } },
      ];
    }

    if (dto.userId) {
      where.users = { some: { userId: Number(dto.userId) } };
    }

    return this.prisma.$transaction(async (tx) => {
      const [data, total] = await Promise.all([
        tx.apiIntegration.findMany({
          where,
          skip,
          take: limit,
          orderBy: { name: 'asc' },
          include: {
            users: {
              select: {
                id: true,
                username: true,
                email: true,
              },
            },
          },
        }),
        tx.apiIntegration.count({ where }),
      ]);

      return {
        data: data.map((i) => this.sanitize(i)),
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    });
  }

  async findOne(id: number): Promise<SanitizedApiIntegration> {
    const api = await this.prisma.apiIntegration.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });

    if (!api) {
      throw new NotFoundException('Integration with ID ' + id + ' not found.');
    }

    return this.sanitize(api);
  }


  async update(
    id: number,
    data: UpdateApiIntegrationDto,
  ): Promise<SanitizedApiIntegration> {
    const existing = await this.prisma.apiIntegration.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Integration with ID ' + id + ' not found.');
    }

    const { userIds, ...updateData } = data;

    if (updateData.password) {
      updateData.password = this.cryptoService.encrypt(updateData.password);
    }

    if (updateData.token != null) {
      updateData.token = this.cryptoService.encrypt(updateData.token);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.apiIntegration.update({
        where: { id },
        data: {
          ...updateData,
          lastModifiedBy: Date.now().toString(),
        },
      });

      if (userIds && userIds.length > 0) {
        await tx.apiIntegrationUser.deleteMany({
          where: { apiIntegrationId: id },
        });

        const users = await tx.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true },
        });

        const validUserIds = users.map((u) => u.id);

        if (users.length !== userIds.length) {
          const notFound = userIds.filter((uid) => !users.some((u) => u.id === uid));
          throw new BadRequestException(
            'Users not found: ' + notFound.map((id) => id).join(', '),
          );
        }

        await tx.apiIntegrationUser.createMany({
          data: validUserIds.map((userId) => ({
            apiIntegrationId: id,
            userId,
          })),
        });
      }

      return updated;
    });

    return this.sanitize(updated);
  }

  async remove(id: number): Promise<{ id: number; deleted: boolean }> {
    const existing = await this.prisma.apiIntegration.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Integration with ID ' + id + ' not found.');
    }

    await this.prisma.apiIntegration.delete({
      where: { id },
    });

    return { id, deleted: true };
  }

  async associateUsers(id: number, data: AssociateUsersDto): Promise<SanitizedApiIntegration> {
    const existing = await this.prisma.apiIntegration.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Integration with ID ' + id + ' not found.');
    }

    const { userIds } = data;

    await this.prisma.$transaction(async (tx) => {
      await tx.apiIntegrationUser.deleteMany({
        where: { apiIntegrationId: id },
      });

      const users = await tx.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true },
      });

      const validUserIds = users.map((u) => u.id);

      if (users.length !== userIds.length) {
        const notFound = userIds.filter((uid) => !users.some((u) => u.id === uid));
        throw new BadRequestException(
          'Users not found: ' + notFound.map((id) => id).join(', '),
        );
      }

      await tx.apiIntegrationUser.createMany({
        data: validUserIds.map((userId) => ({
          apiIntegrationId: id,
          userId,
        })),
      });
    });

    const updated = await this.findOne(id);
    return updated;
  }
}
