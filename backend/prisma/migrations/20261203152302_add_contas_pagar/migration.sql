-- CreateTable
CREATE TABLE "ContaPagarStaging" (
    "id" SERIAL NOT NULL,
    "origem" TEXT NOT NULL,
    "dadosBrutos" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContaPagarStaging_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContaPagar" (
    "id" SERIAL NOT NULL,
    "origem" TEXT NOT NULL,
    "chaveOrigem" TEXT,
    "fornecedorNome" TEXT NOT NULL,
    "fornecedorDoc" TEXT,
    "descricao" TEXT,
    "valor" DECIMAL(10,2) NOT NULL,
    "dataVencimento" TIMESTAMP(3) NOT NULL,
    "dataEmissao" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "detalhesOrigem" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContaPagar_pkey" PRIMARY KEY ("id")
);
