import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { VinculoAnexoService } from './vinculo-anexo.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CreateLoteVinculoAnexoDto } from './dto/create-lote-vinculo-anexo.dto';
import { ExtrairAnexosDto } from './dto/extrair-anexos.dto';
import { EnviarLoteDto } from './dto/enviar-lote.dto';
import { CreateVinculoAnexoDepara } from './dto/create-depara.dto';
import { UpdateVinculoAnexoDepara } from './dto/update-depara.dto';
import { QueryVinculoAnexoDto } from './dto/query-vinculo-anexo.dto';

@Controller('vinculo-anexo')
@UseGuards(JwtAuthGuard)
export class VinculoAnexoController {
  constructor(private readonly service: VinculoAnexoService) {}

  // ---- lotes ----

  @Post('lotes')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  criarLote(@Body() dto: CreateLoteVinculoAnexoDto) {
    return this.service.criarLote(dto);
  }

  @Get('lotes')
  listarLotes(@Query() query: QueryVinculoAnexoDto) {
    return this.service.listarLotes(query);
  }

  @Get('lotes/:id')
  buscarLote(@Param('id') id: string) {
    return this.service.buscarLote(id);
  }

  @Delete('lotes/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  deletarLote(@Param('id') id: string) {
    return this.service.deletarLote(id);
  }

  @Get('lotes/:id/registros')
  listarRegistros(@Param('id') id: string, @Query() query: QueryVinculoAnexoDto) {
    return this.service.listarRegistrosDoLote(id, query);
  }

  @Get('lotes/:id/logs')
  listarLogs(@Param('id') id: string) {
    return this.service.listarLogsDoLote(id);
  }

  // Aplica os de-paras cadastrados em todos os registros PENDENTE do lote,
  // preenchendo tagDestino com os valores convertidos.
  @Post('lotes/:id/aplicar-depara')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  aplicarDepara(@Param('id') id: string) {
    return this.service.aplicarDepara(id);
  }

  // Faz o download de cada arquivo na origem e o upload no destino,
  // registro a registro, salvando log de cada resultado.
  @Post('lotes/:id/enviar')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  enviarLote(@Param('id') id: string, @Body() dto: EnviarLoteDto) {
    return this.service.enviarLote(id, dto);
  }

  // ---- extração ----

  @Post('extrair')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  extrair(@Body() dto: ExtrairAnexosDto) {
    return this.service.extrairAnexos(dto);
  }

  @Post('importar-excel')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'EDIT')
  @UseInterceptors(FileInterceptor('file'))
  importarExcel(
    @UploadedFile() file: any,
    @Body() body: { destino: string; apiIntegrationDestinoId?: string; entidade: string },
  ) {
    return this.service.importarExcel(file, {
      destino: body.destino,
      apiIntegrationDestinoId: body.apiIntegrationDestinoId
        ? Number(body.apiIntegrationDestinoId)
        : undefined,
      entidade: body.entidade,
    });
  }

  // ---- depara ----

  @Get('depara')
  listarDepara(
    @Query('entidade') entidade?: string,
    @Query('origem') origem?: string,
    @Query('destino') destino?: string,
    @Query('campo') campo?: string,
  ) {
    return this.service.listarDepara({ entidade, origem, destino, campo });
  }

  @Post('depara')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  criarDepara(@Body() dto: CreateVinculoAnexoDepara) {
    return this.service.criarDepara(dto);
  }

  @Patch('depara/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  atualizarDepara(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVinculoAnexoDepara) {
    return this.service.atualizarDepara(id, dto);
  }

  @Delete('depara/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  excluirDepara(@Param('id', ParseIntPipe) id: number) {
    return this.service.excluirDepara(id);
  }
}
