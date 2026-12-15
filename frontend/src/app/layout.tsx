import type { Metadata } from "next";

import "./globals.css";
import SessionWarning from '@/components/SessionWarning'; 

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full bg-[#F5F5F5] text-[#191A1C] font-sans">
        {/* Adicione esta linha aqui: */}
        <SessionWarning />
        
        {children}
      </body>
    </html>
  );
}
export const metadata: Metadata = {
  title: "TM - Migração",
  description: "Sistema de migração Trinus",
};


