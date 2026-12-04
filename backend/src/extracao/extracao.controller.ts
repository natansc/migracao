import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common'; // Adicionado Delete
import { ExtracaoService } from './extracao.service';
import { ExtrairUauDto } from './dto/extrair-uau.dto';

@Controller('extracao')
export class ExtracaoController {
  constructor(private readonly extracaoService: ExtracaoService) {}

  @Post('uau')
  async extrairUau(@Body() dto: ExtrairUauDto) {
    return this.extracaoService.extrairDoUau(dto);
  }

  @Post('sienge')
  async extrairSienge() {
    return this.extracaoService.extrairDoSienge();
  }

  @Get('staging')
  async listarStaging() {
    return this.extracaoService.listarStaging();
  }

  @Put('staging/:id/aprovar')
  async aprovar(@Param('id') id: string) {
    return this.extracaoService.aprovarRegistro(Number(id));
  }

  @Post('executar')
  async executar(@Body('apiIntegrationId') apiIntegrationId: number) {
    return this.extracaoService.executarExtracao(apiIntegrationId);
  }

  @Get('lotes')
  async getLotes() {
    return this.extracaoService.listarLotes();
  }

  @Get('lotes/:id/registros')
  async getRegistrosDoLote(@Param('id') loteId: string) {
    return this.extracaoService.listarRegistrosPorLote(loteId);
  }

  // NOVA ROTA DE DELETAR
  @Delete('lotes/:id')
  async deletarLote(@Param('id') id: string) {
    return this.extracaoService.deletarLote(id);
  }
}