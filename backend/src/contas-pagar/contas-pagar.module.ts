import { Module } from '@nestjs/common';
import { ContasPagarService } from './contas-pagar.service';
import { ContasPagarController } from './contas-pagar.controller';
import { DatabaseModule } from '../database/database.module'; // <-- IMPORTANTE
import { AuthModule } from '../auth/auth.module'; // <-- IMPORTANTE

@Module({
  imports: [
    DatabaseModule, // Dá acesso ao PrismaService
    AuthModule,     // Dá acesso ao JwtAuthGuard
  ],
  controllers: [ContasPagarController],
  providers: [ContasPagarService],
})
export class ContasPagarModule {}