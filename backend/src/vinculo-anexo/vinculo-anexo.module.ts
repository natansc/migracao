import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { VinculoAnexoService } from './vinculo-anexo.service';
import { VinculoAnexoController } from './vinculo-anexo.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { UauAnexoIntegration } from './integrations/uau-anexo.integration';
import { SiengeAnexoIntegration } from './integrations/sienge-anexo.integration';

@Module({
  imports: [DatabaseModule, AuthModule, HttpModule],
  controllers: [VinculoAnexoController],
  providers: [VinculoAnexoService, UauAnexoIntegration, SiengeAnexoIntegration],
})
export class VinculoAnexoModule {}
