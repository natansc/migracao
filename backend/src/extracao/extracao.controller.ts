import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ExtracaoService } from './extracao.service';
// Se você usa autenticação (JWT), descomente a linha abaixo e coloque o Guard
// import { AuthGuard } from '@nestjs/passport'; 

@Controller('extracao')
// @UseGuards(AuthGuard('jwt')) // Descomente se sua API for protegida
export class ExtracaoController {
  constructor(private readonly extracaoService: ExtracaoService) {}

  @Post('executar')
  async executar(@Body('apiIntegrationId') apiIntegrationId: number) {
    // Repassa o ID (número) para o service
    return this.extracaoService.executarExtracao(apiIntegrationId);
  }

  // Rota que o Frontend chama para preencher o Dropdown de Lotes
  @Get('lotes')
  async getLotes() {
    return this.extracaoService.listarLotes();
  }

  // Rota que o Frontend chama quando seleciona um Lote na tela
  @Get('lotes/:id/registros')
  async getRegistrosDoLote(@Param('id') loteId: string) {
    return this.extracaoService.listarRegistrosPorLote(loteId);
  }
}