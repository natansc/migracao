import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ApiIntegrationsModule } from './api-integrations/api-integrations.module';
import { CryptoModule } from './common/crypto/crypto.module';
import { ContasPagarModule } from './contas-pagar/contas-pagar.module';
import { ExtracaoModule } from './extracao/extracao.module';
import { DashboardLicencasModule } from './dashboard-licencas/dashboard-licencas.module';
import { ConsultasSalvasModule } from './consultas-salvas/consultas-salvas.module';
import { VinculoAnexoModule } from './vinculo-anexo/vinculo-anexo.module';


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true ,  ignoreEnvFile: process.env.NODE_ENV === 'production'}),
    DatabaseModule,
    UsersModule,

    AuthModule,
    CryptoModule,
    ApiIntegrationsModule,
    ContasPagarModule,
    ExtracaoModule,DashboardLicencasModule,
    ConsultasSalvasModule,
    VinculoAnexoModule,
    
  ],
  controllers: [AppController],
  providers: [AppService],

})
export class AppModule {}



