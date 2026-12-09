import { Module } from '@nestjs/common';
import { DashboardLicencasService } from './dashboard-licencas.service';
import { DashboardLicencasController } from './dashboard-licencas.controller';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [DashboardLicencasController],
  providers: [DashboardLicencasService],
})
export class DashboardLicencasModule {}