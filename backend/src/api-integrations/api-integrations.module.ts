import { Module } from '@nestjs/common';
import { ApiIntegrationsController } from './api-integrations.controller';
import { ApiIntegrationsService } from './api-integrations.service';
import { CryptoModule } from '../common/crypto/crypto.module';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule, CryptoModule],
  controllers: [ApiIntegrationsController],
  providers: [ApiIntegrationsService],
  exports: [ApiIntegrationsService],
})
export class ApiIntegrationsModule {}
