import { Controller, Post, Get, UseGuards, Body, Put, Param } from '@nestjs/common';
import { ExtracaoService } from './extracao.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ExtrairUauDto } from './dto/extrair-uau.dto'; // <-- Importa o DTO

@Controller('extracao')
@UseGuards(JwtAuthGuard)
export class ExtracaoController {
  constructor(private readonly extracaoService: ExtracaoService) {}

  @Post('uau')
  async dispararUau(@Body() extrairUauDto: ExtrairUauDto) {
    return this.extracaoService.extrairDoUau(extrairUauDto); // <-- Repassa o DTO
  }

  @Post('sienge')
  async dispararSienge() {
    return this.extracaoService.extrairDoSienge();
  }

  @Get('staging')
  async listarStaging() {
    return this.extracaoService.listarStaging();
  }
    // Adicione no ExtracaoController:
  @Put('staging/:id/aprovar')
  async aprovar(@Param('id') id: string) {
    return this.extracaoService.aprovarRegistro(Number(id));
  }
    // Rota genérica que vai receber o ID da Integração escolhida
  @Post('executar')
  async executar(@Body() body: { apiIntegrationId: number }) {
    return this.extracaoService.executarExtracao(body.apiIntegrationId);
  }
}