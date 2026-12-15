import { Controller, Get, Post, UseInterceptors, UploadedFile, Query, UseGuards } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DashboardLicencasService } from './dashboard-licencas.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/roles.guard';


@Controller('dashboard-licencas')
@UseGuards(JwtAuthGuard)
export class DashboardLicencasController {
  constructor(private readonly dashboardService: DashboardLicencasService) {}

  @Post('sync/uau/usuarios')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  syncUsuariosUau() {
    return this.dashboardService.syncUsuariosUau();
  }

  @Post('sync/uau/historico')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  syncHistoricoUau(@Query('full') full: string) {
    return this.dashboardService.syncHistoricoUau(full === 'true');
  }

  @Post('sync/sienge')
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  @UseInterceptors(FileInterceptor('file'))
  syncSienge(@UploadedFile() file: any) {
    return this.dashboardService.syncSiengeExcel(file);
  }

  @Get('metrics')
  getMetrics(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.getDashboardData(startDate, endDate);
  }
}
