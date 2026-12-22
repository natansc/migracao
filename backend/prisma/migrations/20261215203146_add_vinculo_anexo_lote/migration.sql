/*
  Warnings:

  - A unique constraint covering the columns `[login,dataAcesso,horaAcesso]` on the table `LicencaSiengeAcesso` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "ApiIntegration" ADD COLUMN     "tipoErp" TEXT;

-- CreateTable
CREATE TABLE "VinculoAnexoLote" (
    "id" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "apiIntegrationOrigemId" INTEGER,
    "apiIntegrationDestinoId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "totalRegistros" INTEGER NOT NULL DEFAULT 0,
    "processados" INTEGER NOT NULL DEFAULT 0,
    "erros" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VinculoAnexoLote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VinculoAnexo" (
    "id" SERIAL NOT NULL,
    "loteId" TEXT,
    "origem" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "entidade" TEXT NOT NULL,
    "chaveOrigem" TEXT NOT NULL,
    "chaveDestino" TEXT,
    "nomeArquivo" TEXT,
    "extensao" TEXT,
    "tamanhoBytes" INTEGER,
    "tagOrigem" JSONB,
    "tagDestino" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "erroMsg" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VinculoAnexo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VinculoAnexoDepara" (
    "id" SERIAL NOT NULL,
    "entidade" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "campo" TEXT NOT NULL,
    "valorOrigem" TEXT NOT NULL,
    "valorDestino" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VinculoAnexoDepara_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VinculoAnexoLog" (
    "id" SERIAL NOT NULL,
    "loteId" TEXT,
    "vinculoAnexoId" INTEGER,
    "nivel" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "detalhes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VinculoAnexoLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VinculoAnexoDepara_entidade_origem_destino_campo_valorOrige_key" ON "VinculoAnexoDepara"("entidade", "origem", "destino", "campo", "valorOrigem");

-- CreateIndex
CREATE UNIQUE INDEX "LicencaSiengeAcesso_login_dataAcesso_horaAcesso_key" ON "LicencaSiengeAcesso"("login", "dataAcesso", "horaAcesso");

-- AddForeignKey
ALTER TABLE "VinculoAnexo" ADD CONSTRAINT "VinculoAnexo_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "VinculoAnexoLote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VinculoAnexoLog" ADD CONSTRAINT "VinculoAnexoLog_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "VinculoAnexoLote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VinculoAnexoLog" ADD CONSTRAINT "VinculoAnexoLog_vinculoAnexoId_fkey" FOREIGN KEY ("vinculoAnexoId") REFERENCES "VinculoAnexo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
