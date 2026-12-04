-- DropForeignKey
ALTER TABLE "ContaPagarStaging" DROP CONSTRAINT "ContaPagarStaging_loteId_fkey";

-- AddForeignKey
ALTER TABLE "ContaPagarStaging" ADD CONSTRAINT "ContaPagarStaging_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "LoteExtracao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
