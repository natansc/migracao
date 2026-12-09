"use client";

import React, { useEffect, useState, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export default function DashboardLicencasPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const authHeaders = () => ({ Authorization: `Bearer ${sessionStorage.getItem("tm_access_token")}` });

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const loadMetrics = () => {
    setLoading(true);
    fetch(`${API_BASE_URL}/dashboard-licencas/metrics`, { headers: authHeaders() })
      .then(async res => {
        if (!res.ok) throw new Error(await res.text());
        return res.json();
      })
      .then(d => setData(d))
      .catch(err => showToast(err.message, "error"))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadMetrics(); }, []);

  const handleSyncUau = async () => {
    setSyncing(true);
    try {
      let res = await fetch(`${API_BASE_URL}/dashboard-licencas/sync/uau/usuarios`, { method: 'POST', headers: authHeaders() });
      if (!res.ok) throw new Error(`UAU Usuários: ${await res.text()}`);
      
      res = await fetch(`${API_BASE_URL}/dashboard-licencas/sync/uau/historico?full=true`, { method: 'POST', headers: authHeaders() });
      if (!res.ok) throw new Error(`UAU Histórico: ${await res.text()}`);

      showToast("Dados do UAU sincronizados!", "success");
      loadMetrics();
    } catch (e: any) {
      showToast(e.message, "error");
    } finally {
      setSyncing(false);
    }
  };

  const handleUploadSienge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSyncing(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${API_BASE_URL}/dashboard-licencas/sync/sienge`, { method: 'POST', headers: authHeaders(), body: formData });
      if (!res.ok) throw new Error(await res.text());
      
      showToast("Planilha Sienge importada!", "success");
      loadMetrics();
    } catch (e: any) {
      showToast(e.message, "error");
    } finally {
      setSyncing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (loading && !data) return <div className="p-8 text-center text-gray-500">Carregando métricas de uso...</div>;

  // Formatar hora do pico (ex: 14:00)
  const horaPicoFormatada = data?.horaPico 
    ? new Date(data.horaPico).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) 
    : '--:--';

  return (
    <section className="p-6 w-full max-w-[1600px] mx-auto space-y-6 bg-[#F3F4F6] min-h-screen">
      
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.type === "success" ? "bg-green-600" : "bg-red-600"}`}>
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#191A1C]">Licenças ERP em Uso</h1>
          <p className="text-sm text-[#6B7280]">Análise de concorrência por hora inteira (UAU & Sienge).</p>
        </div>
        
        <div className="flex gap-2">
          <button onClick={handleSyncUau} disabled={syncing} className="px-4 py-2 bg-[#1A6EE8] text-white rounded-lg text-sm font-semibold hover:bg-[#1656C0] disabled:opacity-50">
            {syncing ? 'Sincronizando...' : '🔄 Sincronizar UAU'}
          </button>
          
          <input type="file" accept=".xlsx" ref={fileInputRef} onChange={handleUploadSienge} className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} disabled={syncing} className="px-4 py-2 bg-[#02D95F] text-white rounded-lg text-sm font-semibold hover:bg-[#02C255] disabled:opacity-50">
            📥 Importar Sienge
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group">
          <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
            Pico Máx. Simultâneo (UAU)
            <span className="cursor-help text-gray-400" title="Maior número de usuários distintos logados dentro de uma mesma hora cheia no dia.">ⓘ</span>
          </h3>
          <p className="text-4xl font-bold text-[#1A6EE8] mt-2">{data?.picoUsuarios || 0}</p>
          <p className="text-xs text-gray-500 mt-2 font-medium bg-blue-50 inline-block px-2 py-1 rounded">
            Hora de Pico: {horaPicoFormatada}
          </p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group">
          <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
            NEO no Pico (UAU)
            <span className="cursor-help text-gray-400" title="Quantidade de usuários do grupo NEO que acessaram na hora de pico.">ⓘ</span>
          </h3>
          <p className="text-4xl font-bold text-[#C261FA] mt-2">{data?.neoNoPicoRaw || 0}</p>
          <p className="text-xs text-gray-500 mt-2">Do grupo NEO ativos</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group">
          <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
            % NEO no Pico (UAU)
            <span className="cursor-help text-gray-400" title="Porcentagem de usuários NEO em relação ao total de acessos na hora de pico.">ⓘ</span>
          </h3>
          <p className="text-4xl font-bold text-gray-800 mt-2">
            {(data?.percentualNeo || 0).toFixed(2).replace('.', ',')}%
          </p>
          <p className="text-xs text-gray-500 mt-2">Fatia do sistema na hora</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group">
          <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
            Sienge no Último Dia
            <span className="cursor-help text-gray-400" title="Usuários distintos que acessaram o Sienge na data mais recente importada.">ⓘ</span>
          </h3>
          <p className="text-4xl font-bold text-[#02D95F] mt-2">{data?.siengePicoDia || 0}</p>
          <p className="text-xs text-gray-500 mt-2">NEO Sienge: <span className="font-bold text-[#C261FA]">{data?.siengeNeo || 0}</span></p>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div className="lg:col-span-2 bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-sm font-bold text-gray-800 mb-1">Curva de Acesso no Dia (UAU)</h3>
          <p className="text-xs text-gray-500 mb-4">Mostra o volume de usuários distintos em cada hora do dia.</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.acessosPorHoraUau || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="hora" tickFormatter={(val: any) => val !== undefined ? `${val}h` : ''} />
                <YAxis />
                <Tooltip labelFormatter={(val: any) => val !== undefined ? `Horário: ${val}:00` : ''} />
                <Line type="monotone" dataKey="total" stroke="#1A6EE8" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-sm font-bold text-gray-800 mb-1">Histórico de Picos</h3>
          <p className="text-xs text-gray-500 mb-4">Volume de usuários únicos nos últimos dias.</p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.acessosPorDiaUau || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="dia" tickFormatter={(val: any) => val ? new Date(val).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''} />
                <YAxis />
                <Tooltip labelFormatter={(val: any) => val ? new Date(val).toLocaleDateString('pt-BR') : ''} />
                <Bar dataKey="total" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}