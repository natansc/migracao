# Modelos de código do backend

Exemplo com o recurso fictício `CentroCusto` (`centros-custo`). Troque nomes e campos; não deixe comentários do modelo no código final.

## schema.prisma

```prisma
model CentroCusto {
  id          Int       @id @default(autoincrement())
  codigo      String    @unique
  nome        String
  valorOrcado Decimal   @db.Decimal(15, 2)
  dataInicio  DateTime
  dataFim     DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}
```

## dto/create-centro-custo.dto.ts

```ts
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateCentroCustoDto {
  @IsString({ message: 'O código deve ser um texto.' })
  @IsNotEmpty({ message: 'O código é obrigatório.' })
  codigo: string;

  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  nome: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'O valor orçado deve ser um número com até 2 casas.' })
  valorOrcado: number;

  @IsDateString({}, { message: 'Data de início inválida.' })
  dataInicio: string;

  @IsDateString({}, { message: 'Data de fim inválida.' })
  @IsOptional()
  dataFim?: string;
}
```

## dto/update-centro-custo.dto.ts

```ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateCentroCustoDto } from './create-centro-custo.dto';

export class UpdateCentroCustoDto extends PartialType(CreateCentroCustoDto) {}
```

## dto/query-centro-custo.dto.ts

```ts
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryCentroCustoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  @IsOptional()
  limit?: number;

  @IsString()
  @IsOptional()
  search?: string;
}
```

## centros-custo.service.ts

```ts
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { CentroCusto, Prisma } from '../generated/prisma/client.js';
import { CreateCentroCustoDto } from './dto/create-centro-custo.dto';
import { QueryCentroCustoDto } from './dto/query-centro-custo.dto';
import { UpdateCentroCustoDto } from './dto/update-centro-custo.dto';

@Injectable()
export class CentrosCustoService {
  constructor(private readonly prisma: PrismaService) {}

  private serialize(item: CentroCusto) {
    return { ...item, valorOrcado: Number(item.valorOrcado) };
  }

  private async garantirCodigoLivre(codigo: string, ignorarId?: number) {
    const existente = await this.prisma.centroCusto.findUnique({ where: { codigo } });
    if (existente && existente.id !== ignorarId) {
      throw new ConflictException('Já existe um centro de custo com esse código.');
    }
  }

  async create(dto: CreateCentroCustoDto) {
    await this.garantirCodigoLivre(dto.codigo);
    const item = await this.prisma.centroCusto.create({
      data: {
        ...dto,
        dataInicio: new Date(dto.dataInicio),
        dataFim: dto.dataFim ? new Date(dto.dataFim) : null,
      },
    });
    return this.serialize(item);
  }

  async findAll(query: QueryCentroCustoDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.CentroCustoWhereInput = query.search
      ? {
          OR: [
            { codigo: { contains: query.search, mode: 'insensitive' } },
            { nome: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [total, items] = await Promise.all([
      this.prisma.centroCusto.count({ where }),
      this.prisma.centroCusto.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { nome: 'asc' },
      }),
    ]);

    return {
      data: items.map((item) => this.serialize(item)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: number) {
    const item = await this.prisma.centroCusto.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Centro de custo não encontrado.');
    return this.serialize(item);
  }

  async update(id: number, dto: UpdateCentroCustoDto) {
    await this.findOne(id);
    if (dto.codigo) await this.garantirCodigoLivre(dto.codigo, id);
    const item = await this.prisma.centroCusto.update({
      where: { id },
      data: {
        ...dto,
        dataInicio: dto.dataInicio ? new Date(dto.dataInicio) : undefined,
        dataFim: dto.dataFim ? new Date(dto.dataFim) : dto.dataFim,
      },
    });
    return this.serialize(item);
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.centroCusto.delete({ where: { id } });
    return { message: 'Centro de custo excluído com sucesso.' };
  }
}
```

Em campo opcional, `undefined` mantém o valor e `null` limpa. Por isso o update repassa `dto.dataFim` quando não há data.

## centros-custo.controller.ts

```ts
import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { CentrosCustoService } from './centros-custo.service';
import { CreateCentroCustoDto } from './dto/create-centro-custo.dto';
import { QueryCentroCustoDto } from './dto/query-centro-custo.dto';
import { UpdateCentroCustoDto } from './dto/update-centro-custo.dto';

@Controller('centros-custo')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CentrosCustoController {
  constructor(private readonly centrosCustoService: CentrosCustoService) {}

  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateCentroCustoDto) {
    return this.centrosCustoService.create(dto);
  }

  @Get()
  findAll(@Query() query: QueryCentroCustoDto) {
    return this.centrosCustoService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.centrosCustoService.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMIN')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCentroCustoDto) {
    return this.centrosCustoService.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.centrosCustoService.remove(id);
  }
}
```

Rotas fixas (`@Get('lotes')`) vêm antes de `@Get(':id')`.

## centros-custo.module.ts

```ts
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { CentrosCustoController } from './centros-custo.controller';
import { CentrosCustoService } from './centros-custo.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [CentrosCustoController],
  providers: [CentrosCustoService],
})
export class CentrosCustoModule {}
```

`CryptoModule` é global e não precisa ser importado. Chamadas HTTP a ERP exigem `HttpModule` de `@nestjs/axios`.
