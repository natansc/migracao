import { Module } from '@nestjs/common';
import { ConsultasSalvasService } from './consultas-salvas.service';
import { ConsultasSalvasController } from './consultas-salvas.controller';
import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [ConsultasSalvasController],
  providers: [ConsultasSalvasService],
})
export class ConsultasSalvasModule {}
