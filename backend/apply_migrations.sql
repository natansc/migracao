-- =============================================================
-- MIGRATIONS PENDENTES — aplicar no banco migracao
-- Ordem: 1) add_vinculo_anexo_lote  2) add_consultas_salvas
-- =============================================================

-- ── Migration 1: 20261215203146_add_vinculo_anexo_lote ────────

-- AlterTable
ALTER TABLE "ApiIntegration" ADD COLUMN IF NOT EXISTS "tipoErp" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "VinculoAnexoLote" (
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

CREATE TABLE IF NOT EXISTS "VinculoAnexo" (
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

CREATE TABLE IF NOT EXISTS "VinculoAnexoDepara" (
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

CREATE TABLE IF NOT EXISTS "VinculoAnexoLog" (
    "id" SERIAL NOT NULL,
    "loteId" TEXT,
    "vinculoAnexoId" INTEGER,
    "nivel" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "detalhes" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VinculoAnexoLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VinculoAnexoDepara_entidade_origem_destino_campo_valorOrige_key"
    ON "VinculoAnexoDepara"("entidade", "origem", "destino", "campo", "valorOrigem");

CREATE UNIQUE INDEX IF NOT EXISTS "LicencaSiengeAcesso_login_dataAcesso_horaAcesso_key"
    ON "LicencaSiengeAcesso"("login", "dataAcesso", "horaAcesso");

-- Foreign keys (IF NOT EXISTS via DO block)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'VinculoAnexo_loteId_fkey'
  ) THEN
    ALTER TABLE "VinculoAnexo" ADD CONSTRAINT "VinculoAnexo_loteId_fkey"
      FOREIGN KEY ("loteId") REFERENCES "VinculoAnexoLote"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'VinculoAnexoLog_loteId_fkey'
  ) THEN
    ALTER TABLE "VinculoAnexoLog" ADD CONSTRAINT "VinculoAnexoLog_loteId_fkey"
      FOREIGN KEY ("loteId") REFERENCES "VinculoAnexoLote"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'VinculoAnexoLog_vinculoAnexoId_fkey'
  ) THEN
    ALTER TABLE "VinculoAnexoLog" ADD CONSTRAINT "VinculoAnexoLog_vinculoAnexoId_fkey"
      FOREIGN KEY ("vinculoAnexoId") REFERENCES "VinculoAnexo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- ── Migration 2: 20261215220000_add_consultas_salvas ──────────

CREATE TABLE IF NOT EXISTS "ConsultaSalva" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "apiIntegrationId" INTEGER NOT NULL,
    "entidade" TEXT NOT NULL,
    "idConsulta" TEXT,
    "parametros" JSONB,
    "descricao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsultaSalva_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ConsultaSalva_apiIntegrationId_fkey'
  ) THEN
    ALTER TABLE "ConsultaSalva" ADD CONSTRAINT "ConsultaSalva_apiIntegrationId_fkey"
      FOREIGN KEY ("apiIntegrationId") REFERENCES "ApiIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- ── Registrar as migrations na tabela de controle do Prisma ───

INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
VALUES
  (gen_random_uuid(), 'manual', now(), '20261215203146_add_vinculo_anexo_lote', NULL, NULL, now(), 1),
  (gen_random_uuid(), 'manual', now(), '20261215220000_add_consultas_salvas', NULL, NULL, now(), 1)
ON CONFLICT (migration_name) DO NOTHING;
