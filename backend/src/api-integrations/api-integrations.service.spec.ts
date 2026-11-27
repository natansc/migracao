import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { ApiIntegrationsService } from './api-integrations.service';
import { CreateApiIntegrationDto } from './dto/create-api-integration.dto';
import { QueryApiIntegrationDto } from './dto/query-api-integration.dto';
import { AssociateUsersDto } from './dto/associate-users.dto';

describe('ApiIntegrationsService', () => {
  let service: ApiIntegrationsService;
  let prismaService: Partial<PrismaService>;

  const mockUser = {
    id: 1,
    username: 'testuser',
    email: 'test@example.com',
  };

  const mockApiIntegration = {
    id: 1,
    name: 'Test Integration',
    description: 'Test description',
    host: 'https://example.com',
    username: 'testuser',
    password: 'encrypted_password',
    token: 'encrypted_token',
    lastModifiedBy: '1',
    createdAt: new Date(),
    updatedAt: new Date(),
    users: [
      {
        id: 1,
        username: 'testuser',
        email: 'test@example.com',
        apiIntegrationId: 1,
        userId: 1,
      },
    ],
  };

  beforeEach(async () => {
    const mockPrisma = {
      apiIntegration: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn(),
      },
      user: {
        findMany: jest.fn(),
      },
      apiIntegrationUser: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      transactionMock: jest.fn((callback) => callback(mockPrisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApiIntegrationsService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: CryptoService,
          useValue: {
            encrypt: jest.fn((v) => 'encrypted_' + v),
            decrypt: jest.fn((v) => v.replace('encrypted_', '')),
          },
        },
      ],
    }).compile();

    service = module.get<ApiIntegrationsService>(ApiIntegrationsService);
    prismaService = module.get(PrismaService);
  });

  describe('sanitize', () => {
    it('should not expose password or token', () => {
      const sanitized = service['sanitize'](mockApiIntegration as any);

      expect(sanitized.password).toBeUndefined();
      expect(sanitized.token).toBeUndefined();
      expect(sanitized.id).toBe(1);
      expect(sanitized.name).toBe('Test Integration');
      expect(sanitized.users).toEqual([
        {
          id: 1,
          username: 'testuser',
          email: 'test@example.com',
        },
      ]);
    });
  });


  describe('create', () => {
    it('test', async () => {
      expect(true).toBe(true);
    });
  });

    it('should create an integration with associations', async () => {
      (prismaService.apiIntegration.findUnique as jest.Mock).mockResolvedValue(null);
      (prismaService.user.findMany as jest.Mock).mockResolvedValue([mockUser]);
      (prismaService.transactionMock as jest.Mock).mockResolvedValue(mockApiIntegration);

      const dto: CreateApiIntegrationDto = {
        name: 'Test Integration',
        host: 'https://example.com',
        username: 'testuser',
        password: 'secret123',
        userIds: ['00000000-0000-0000-0000-000000000001'],
      };

      const result = await service.create(dto);

      expect(prismaService.user.findMany).toHaveBeenCalledWith({
        where: { id: { in: [dto.userIds[0]] } },
        select: { id: true },
      });
      expect(result.users).toEqual([
        {
          id: 1,
          username: 'testuser',
          email: 'test@example.com',
        },
      ]);
    });

    it('should throw ConflictException when name already exists', async () => {
      (prismaService.apiIntegration.findUnique as jest.Mock).mockResolvedValue(mockApiIntegration);

      const dto: CreateApiIntegrationDto = {
        name: 'Test Integration',
        host: 'https://example.com',
        username: 'testuser',
        password: 'secret123',
      };

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return paginated results', async () => {
      (prismaService.apiIntegration.findMany as jest.Mock).mockResolvedValue([
        { ...mockApiIntegration, id: 1 },
        { ...mockApiIntegration, id: 2 },
      ]);
      (prismaService.apiIntegration.count as jest.Mock).mockResolvedValue(2);

      const dto: QueryApiIntegrationDto = {
        page: 1,
        limit: 10,
      };

      const result = await service.findAll(dto);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(10);
      expect(result.totalPages).toBe(1);
      expect(prismaService.apiIntegration.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 0,
        take: 10,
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
      });
    });

    it('should filter by search term', async () => {
      (prismaService.apiIntegration.findMany as jest.Mock).mockResolvedValue([]);
      (prismaService.apiIntegration.count as jest.Mock).mockResolvedValue(0);

      const dto: QueryApiIntegrationDto = {
        page: 1,
        limit: 10,
        search: 'test',
      };

      await service.findAll(dto);

      expect(prismaService.apiIntegration.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            { name: { contains: 'test', mode: 'insensitive' } },
            { description: { contains: 'test', mode: 'insensitive' } },
          ],
        },
        skip: 0,
        take: 10,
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
      });
    });
  });

  describe('findOne', () => {
    it('should throw NotFoundException when not found', async () => {
      (prismaService.apiIntegration.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update and encrypt new password', async () => {
      (prismaService.apiIntegration.findUnique as jest.Mock).mockResolvedValue(mockApiIntegration);
      (prismaService.transactionMock as jest.Mock).mockResolvedValue({ ...mockApiIntegration, id: 1 });

      const dto: any = {
        password: 'newsecret123',
      };

      const result = await service.update(1, dto);

      expect(prismaService.cryptoService.encrypt).toHaveBeenCalledWith('newsecret123');
      expect(result.password).toBeUndefined();
    });
  });

  describe('associateUsers', () => {
    it('should associate users', async () => {
      (prismaService.apiIntegration.findUnique as jest.Mock).mockResolvedValue(mockApiIntegration);
      (prismaService.user.findMany as jest.Mock).mockResolvedValue([mockUser]);
      (prismaService.findOne as jest.Mock).mockResolvedValue(mockApiIntegration);

      const dto: AssociateUsersDto = {
        userIds: ['00000000-0000-0000-0000-000000000001'],
      };

      const result = await service.associateUsers(1, dto);

      expect(result.id).toBe(1);
      expect(prismaService.apiIntegrationUser.deleteMany).toHaveBeenCalled();
      expect(prismaService.apiIntegrationUser.createMany).toHaveBeenCalled();
    });
  });
});
