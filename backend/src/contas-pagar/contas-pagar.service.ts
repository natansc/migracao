import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateContaPagarDto } from './dto/create-contas-pagar.dto';
import { UpdateContaPagarDto } from './dto/update-contas-pagar.dto';

@Injectable()
export class ContasPagarService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateContaPagarDto) {
    const conta = await this.prisma.contaPagar.create({
      data: {
        origem: dto.origem || 'MANUAL',
        chaveOrigem: dto.chaveOrigem,
        fornecedorNome: dto.fornecedorNome,
        fornecedorDoc: dto.fornecedorDoc,
        descricao: dto.descricao,
        valor: dto.valor,
        dataVencimento: new Date(dto.dataVencimento),
        dataEmissao: dto.dataEmissao ? new Date(dto.dataEmissao) : null,
        status: dto.status,
      },
    });
    
    return { ...conta, valor: Number(conta.valor) };
  }

  async findAll() {
    const contas = await this.prisma.contaPagar.findMany({
      orderBy: { dataVencimento: 'asc' },
    });
    return contas.map(c => ({ ...c, valor: Number(c.valor) }));
  }

  async findOne(id: number) {
    const conta = await this.prisma.contaPagar.findUnique({ where: { id } });
    if (!conta) throw new NotFoundException('Conta a pagar não encontrada');
    return { ...conta, valor: Number(conta.valor) };
  }

  async update(id: number, dto: UpdateContaPagarDto) {
    await this.findOne(id);

    const conta = await this.prisma.contaPagar.update({
      where: { id },
      data: {
        ...dto,
        dataVencimento: dto.dataVencimento ? new Date(dto.dataVencimento) : undefined,
        dataEmissao: dto.dataEmissao ? new Date(dto.dataEmissao) : undefined,
        valor: dto.valor,
      },
    });
    
    return { ...conta, valor: Number(conta.valor) };
  }

  async remove(id: number) {
    await this.findOne(id);
    await this.prisma.contaPagar.delete({ where: { id } });
    return { message: 'Conta excluída com sucesso' };
  }
}