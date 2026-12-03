/*
  Warnings:

  - The primary key for the `ContaPagarStaging` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `origem` on the `ContaPagarStaging` table. All the data in the column will be lost.
  - Added the required column `loteId` to the `ContaPagarStaging` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "ContaPagarStaging" DROP CONSTRAINT "ContaPagarStaging_pkey",
DROP COLUMN "origem",
ADD COLUMN     "loteId" TEXT NOT NULL,
ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "id" SET DATA TYPE TEXT,
ADD CONSTRAINT "ContaPagarStaging_pkey" PRIMARY KEY ("id");
DROP SEQUENCE "ContaPagarStaging_id_seq";

-- CreateTable
CREATE TABLE "LoteExtracao" (
    "id" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "dataHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "totalRecords" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LoteExtracao_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "ContaPagarStaging" ADD CONSTRAINT "ContaPagarStaging_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "LoteExtracao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
