import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiIntegrationsService } from './api-integrations.service';
import { CreateApiIntegrationDto } from './dto/create-api-integration.dto';
import { UpdateApiIntegrationDto } from './dto/update-api-integration.dto';
import { QueryApiIntegrationDto } from './dto/query-api-integration.dto';
import { AssociateUsersDto } from './dto/associate-users.dto';
import { AdminGuard } from './guards/admin.guard';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';

@Controller('api-integrations')
@UseGuards(JwtAuthGuard, AdminGuard)
export class ApiIntegrationsController {
  constructor(private readonly apiIntegrationsService: ApiIntegrationsService) {}

  @Post()
  create(@Body() createDto: CreateApiIntegrationDto) {
    return this.apiIntegrationsService.create(createDto);
  }

  @Get()
  findAll(@Query() queryDto: QueryApiIntegrationDto) {
    return this.apiIntegrationsService.findAll(queryDto);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.apiIntegrationsService.findOne(Number(id));
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDto: UpdateApiIntegrationDto) {
    return this.apiIntegrationsService.update(Number(id), updateDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.apiIntegrationsService.remove(Number(id));
  }

  @Put(':id/users')
  associateUsers(@Param('id') id: string, @Body() associateDto: AssociateUsersDto) {
    return this.apiIntegrationsService.associateUsers(Number(id), associateDto);
  }
}
