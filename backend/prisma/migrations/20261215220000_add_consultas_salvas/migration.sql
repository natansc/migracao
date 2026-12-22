-- CreateTable
CREATE TABLE "ConsultaSalva" (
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

-- AddForeignKey
ALTER TABLE "ConsultaSalva" ADD CONSTRAINT "ConsultaSalva_apiIntegrationId_fkey" FOREIGN KEY ("apiIntegrationId") REFERENCES "ApiIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
