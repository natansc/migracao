import { Controller, Get, Post, UseInterceptors, UploadedFile, Query } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DashboardLicencasService } from './dashboard-licencas.service';

@Controller('dashboard-licencas')
export class DashboardLicencasController {
  constructor(private readonly dashboardService: DashboardLicencasService) {}

  @Post('sync/uau/usuarios')
  syncUsuariosUau() {
    return this.dashboardService.syncUsuariosUau();
  }

  @Post('sync/uau/historico')
  syncHistoricoUau(@Query('full') full: string) {
    return this.dashboardService.syncHistoricoUau(full === 'true');
  }

  @Post('sync/sienge')
  @UseInterceptors(FileInterceptor('file'))
  syncSienge(@UploadedFile() file: any) {
    return this.dashboardService.syncSiengeExcel(file);
  }

  @Get('metrics')
  getMetrics() {
    return this.dashboardService.getDashboardData();
  }
}