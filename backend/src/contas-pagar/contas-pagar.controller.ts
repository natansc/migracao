import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ContasPagarService } from './contas-pagar.service';
import { CreateContaPagarDto } from './dto/create-contas-pagar.dto';
import { UpdateContaPagarDto } from './dto/update-contas-pagar.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('contas-pagar')
@UseGuards(JwtAuthGuard)
export class ContasPagarController {
  constructor(private readonly contasPagarService: ContasPagarService) {}

  @Post()
  create(@Body() createContaPagarDto: CreateContaPagarDto) {
    return this.contasPagarService.create(createContaPagarDto);
  }

  @Get()
  findAll() {
    return this.contasPagarService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.contasPagarService.findOne(Number(id));
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateContaPagarDto: UpdateContaPagarDto) {
    return this.contasPagarService.update(Number(id), updateContaPagarDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.contasPagarService.remove(Number(id));
  }
}