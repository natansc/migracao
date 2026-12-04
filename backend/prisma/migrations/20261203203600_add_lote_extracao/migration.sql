/*
  Warnings:

  - The primary key for the `ContaPagarStaging` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `ContaPagarStaging` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `origem` to the `ContaPagarStaging` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "ContaPagarStaging" DROP CONSTRAINT "ContaPagarStaging_loteId_fkey";

-- AlterTable
ALTER TABLE "ContaPagarStaging" DROP CONSTRAINT "ContaPagarStaging_pkey",
ADD COLUMN     "origem" TEXT NOT NULL,
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ALTER COLUMN "loteId" DROP NOT NULL,
ADD CONSTRAINT "ContaPagarStaging_pkey" PRIMARY KEY ("id");

-- AddForeignKey
ALTER TABLE "ContaPagarStaging" ADD CONSTRAINT "ContaPagarStaging_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "LoteExtracao"("id") ON DELETE SET NULL ON UPDATE CASCADE;
