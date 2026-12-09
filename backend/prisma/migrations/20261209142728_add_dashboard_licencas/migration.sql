-- CreateTable
CREATE TABLE "LicencaUauHistorico" (
    "id" SERIAL NOT NULL,
    "codigo" INTEGER NOT NULL,
    "estacao" TEXT NOT NULL,
    "informacao" TEXT NOT NULL,
    "dataHora" TIMESTAMP(3) NOT NULL,
    "status" INTEGER NOT NULL,
    "acao" TEXT NOT NULL,
    "dataFim" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LicencaUauHistorico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LicencaUauUsuario" (
    "login" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "grupoDesc" TEXT NOT NULL,
    "grupoCod" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LicencaUauUsuario_pkey" PRIMARY KEY ("login")
);

-- CreateTable
CREATE TABLE "LicencaSiengeAcesso" (
    "id" SERIAL NOT NULL,
    "login" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "dataAcesso" TIMESTAMP(3) NOT NULL,
    "horaAcesso" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LicencaSiengeAcesso_pkey" PRIMARY KEY ("id")
);
