import { Module } from '@nestjs/common';
import { ExtracaoService } from './extracao.service';
import { ExtracaoController } from './extracao.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { HttpModule } from '@nestjs/axios'; // <-- Importante
import { UauIntegration } from './integrations/uau.integration';
import { SiengeIntegration } from './integrations/sienge.integration';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    HttpModule, // Permite fazer chamadas externas
  ],
  controllers: [ExtracaoController],
  providers: [
    ExtracaoService,
    UauIntegration,
    SiengeIntegration,
  ],
})
export class ExtracaoModule {}