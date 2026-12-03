import { Controller, Post, Get, UseGuards, Body, Put, Param } from '@nestjs/common';
import { ExtracaoService } from './extracao.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('extracao')
@UseGuards(JwtAuthGuard)
export class ExtracaoController {
  constructor(private readonly extracaoService: ExtracaoService) {}

  // Rota genérica que recebe o ID da Integração escolhida na tela
  @Post('executar')
  async executar(@Body() body: { apiIntegrationId: number }) {
    return this.extracaoService.executarExtracao(body.apiIntegrationId);
  }

  // Lista o que está na sala de espera (Staging)
  @Get('staging')
  async listarStaging() {
    return this.extracaoService.listarStaging();
  }

  // Aprova o registro e manda para a tabela oficial
  @Put('staging/:id/aprovar')
  async aprovar(@Param('id') id: string) {
    return this.extracaoService.aprovarRegistro(Number(id));
  }
}