import { Module } from '@nestjs/common';
import { ApiIntegrationsService } from './api-integrations.service';
import { ApiIntegrationsController } from './api-integrations.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module'; // <-- IMPORTANTE: Importar o AuthModule

@Module({
  imports: [
    DatabaseModule,
    AuthModule, // <-- IMPORTANTE: Adicionar aqui
  ],
  controllers: [ApiIntegrationsController],
  providers: [ApiIntegrationsService],
})
export class ApiIntegrationsModule {}