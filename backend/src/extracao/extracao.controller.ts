import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards } from '@nestjs/common';
import { ExtracaoService } from './extracao.service';
import { ExtrairUauDto } from './dto/extrair-uau.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';


@Controller('extracao')
@UseGuards(JwtAuthGuard)
export class ExtracaoController {
  constructor(private readonly extracaoService: ExtracaoService) {}

  @Post('uau')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  async extrairUau(@Body() dto: ExtrairUauDto) {
    return this.extracaoService.extrairDoUau(dto);
  }

  @Post('sienge')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  async extrairSienge() {
    return this.extracaoService.extrairDoSienge();
  }

  @Get('staging')
  async listarStaging() {
    return this.extracaoService.listarStaging();
  }

  @Put('staging/:id/aprovar')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  async aprovar(@Param('id') id: string) {
    return this.extracaoService.aprovarRegistro(Number(id));
  }

  @Post('executar')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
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

  @Delete('lotes/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async deletarLote(@Param('id') id: string) {
    return this.extracaoService.deletarLote(id);
  }
}
