import { Module } from '@nestjs/common';
import { DashboardLicencasService } from './dashboard-licencas.service';
import { DashboardLicencasController } from './dashboard-licencas.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [DashboardLicencasController],
  providers: [DashboardLicencasService],
})
export class DashboardLicencasModule {}