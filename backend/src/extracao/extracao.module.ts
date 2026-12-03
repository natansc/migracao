import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios'; // 1. Importe o HttpModule
import { ExtracaoService } from './extracao.service';
import { ExtracaoController } from './extracao.controller';
import { PrismaService } from '../database/prisma.service';
import { UauIntegration } from './integrations/uau.integration';
import { SiengeIntegration } from './integrations/sienge.integration';

@Module({
  imports: [HttpModule], // 2. Adicione o HttpModule aqui
  controllers: [ExtracaoController],
  providers: [
    ExtracaoService, 
    PrismaService, 
    UauIntegration, 
    SiengeIntegration
    // 3. NÃO adicione HttpService aqui
  ],
})
export class ExtracaoModule {}