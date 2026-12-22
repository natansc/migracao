import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { ConsultasSalvasService } from './consultas-salvas.service';
import { CreateConsultaSalvaDto } from './dto/create-consulta-salva.dto';
import { UpdateConsultaSalvaDto } from './dto/update-consulta-salva.dto';
import { QueryConsultaSalvaDto } from './dto/query-consulta-salva.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('consultas-salvas')
export class ConsultasSalvasController {
  constructor(private readonly service: ConsultasSalvasService) {}

  @Post()
  @Roles('ADMIN', 'EDIT')
  create(@Body() dto: CreateConsultaSalvaDto) {
    return this.service.create(dto);
  }

  @Get()
  findAll(@Query() query: QueryConsultaSalvaDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'EDIT')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateConsultaSalvaDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
