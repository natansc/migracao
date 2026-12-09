/*
  Warnings:

  - A unique constraint covering the columns `[codigo]` on the table `LicencaUauHistorico` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "LicencaUauHistorico" ADD COLUMN     "login" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "LicencaUauHistorico_codigo_key" ON "LicencaUauHistorico"("codigo");
