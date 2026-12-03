import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards, Req, Put } from '@nestjs/common';
import { ApiIntegrationsService } from './api-integrations.service';
import { CreateApiIntegrationDto } from './dto/create-api-integration.dto';
import { UpdateApiIntegrationDto } from './dto/update-api-integration.dto';
import { QueryApiIntegrationDto } from './dto/query-api-integration.dto';
import { AssociateUsersDto } from './dto/associate-users.dto';
import { AdminGuard } from './guards/admin.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard'; // Ajuste o caminho se necessário

@Controller('api-integrations')
@UseGuards(JwtAuthGuard, AdminGuard)
export class ApiIntegrationsController {
  constructor(private readonly apiIntegrationsService: ApiIntegrationsService) {}

  @Post()
  create(@Body() createDto: CreateApiIntegrationDto, @Req() req: any) {
    return this.apiIntegrationsService.create(createDto, req.user);
  }

  @Get()
  findAll(@Query() query: QueryApiIntegrationDto) {
    return this.apiIntegrationsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.apiIntegrationsService.findOne(Number(id));
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDto: UpdateApiIntegrationDto, @Req() req: any) {
    return this.apiIntegrationsService.update(Number(id), updateDto, req.user);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.apiIntegrationsService.remove(Number(id));
  }

  @Put(':id/users')
  associateUsers(@Param('id') id: string, @Body() dto: AssociateUsersDto) {
    return this.apiIntegrationsService.associateUsers(Number(id), dto.userIds.map(Number));
  }
}