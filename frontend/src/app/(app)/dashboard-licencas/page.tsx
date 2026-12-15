"use client";

import React, { useEffect, useState, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { fetchClient } from "@/lib/api/api-integrations";

export default function DashboardLicencasPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hoje = new Date().toISOString().split("T")[0];
  const [startDate, setStartDate] = useState(hoje);
  const [endDate, setEndDate] = useState(hoje);

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const loadMetrics = async () => {
    if (syncing) return; 
    setLoading(true);
    const query = new URLSearchParams();
    if (startDate) query.append("startDate", startDate);
    if (endDate) query.append("endDate", endDate);

    try {
      const d = await fetchClient<any>(`/dashboard-licencas/metrics?${query.toString()}`);
      setData(d);
    } catch (err: any) {
      if (err.message !== 'Sessão expirada' && err.message !== 'Servidor offline') {
        showToast(err.message, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadMetrics(); }, []);

  const handleSyncUau = async () => {
    setSyncing(true);
    try {
      await fetchClient(`/dashboard-licencas/sync/uau/usuarios`, { method: 'POST' });
      await fetchClient(`/dashboard-licencas/sync/uau/historico?full=true`, { method: 'POST' });

      showToast("Dados do UAU sincronizados!", "success");
      await loadMetrics(); 
    } catch (e: any) {
      if (e.message !== 'Sessão expirada' && e.message !== 'Servidor offline') {
        showToast(e.message, "error");
      }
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
      await fetchClient(`/dashboard-licencas/sync/sienge`, { method: 'POST', body: formData });
      
      showToast("Planilha Sienge importada!", "success");
      await loadMetrics();
    } catch (e: any) {
      if (e.message !== 'Sessão expirada' && e.message !== 'Servidor offline') {
        showToast(e.message, "error");
      }
    } finally {
      setSyncing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (loading && !data) return <div className="p-8 text-center text-gray-500">Carregando métricas de uso...</div>;

  const horaPicoFormatada = data?.dataPico && data?.horaPico 
    ? `${data.dataPico} às ${data.horaPico}` 
    : '--';

  return (
    <section className="p-6 w-full max-w-[1600px] mx-auto space-y-6 bg-[#F3F4F6] min-h-screen">
      
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.type === "success" ? "bg-green-600" : "bg-red-600"}`}>
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      )}

      {/* Header Principal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#191A1C]">Licenças ERP em Uso</h1>
          <p className="text-sm text-[#6B7280]">Análise de concorrência e acessos simultâneos (UAU & Sienge).</p>
        </div>
        
        <div className="flex gap-2">
          <button 
            onClick={handleSyncUau} 
            disabled={syncing || loading} 
            className="px-4 py-2 bg-[#1A6EE8] text-white rounded-lg text-sm font-semibold hover:bg-[#1656C0] disabled:opacity-50"
          >
            {syncing ? 'Sincronizando...' : '🔄 Sincronizar UAU'}
          </button>
          
          <input type="file" accept=".xlsx" ref={fileInputRef} onChange={handleUploadSienge} className="hidden" />
          <button 
            onClick={() => fileInputRef.current?.click()} 
            disabled={syncing || loading} 
            className="px-4 py-2 bg-[#02D95F] text-white rounded-lg text-sm font-semibold hover:bg-[#02C255] disabled:opacity-50"
          >
            📥 Importar Sienge
          </button>
        </div>
      </div>

      {/* BARRA DE FILTROS */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Data Início</label>
          <input 
            type="date" 
            value={startDate} 
            onChange={(e) => setStartDate(e.target.value)} 
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-[#1A6EE8] focus:outline-none" 
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Data Fim</label>
          <input 
            type="date" 
            value={endDate} 
            onChange={(e) => setEndDate(e.target.value)} 
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-[#1A6EE8] focus:outline-none" 
          />
        </div>
        <button 
          onClick={loadMetrics} 
          disabled={syncing || loading}
          className="px-6 py-2 bg-gray-800 text-white rounded-lg text-sm font-semibold hover:bg-gray-900 transition-colors h-[38px] disabled:opacity-50"
        >
          {loading ? 'Filtrando...' : 'Filtrar Período'}
        </button>
      </div>

      {/* CARDS DE KPI */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
              Pico Máx. Simultâneo (UAU)
              <span className="cursor-help text-gray-400" title="O maior número de usuários logados ao mesmo tempo em uma única hora, dentro do período filtrado.">ⓘ</span>
            </h3>
            <p className="text-4xl font-bold text-[#1A6EE8] mt-2">{data?.picoUsuarios || 0}</p>
          </div>
          <div className="mt-4">
            <p className="text-xs text-blue-700 font-medium bg-blue-50 inline-block px-2 py-1 rounded">
              Registrado em: {horaPicoFormatada}
            </p>
            <p className="text-[10px] text-gray-400 uppercase font-semibold mt-2">Maior simultaneidade no período</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
              NEO no Pico (UAU)
              <span className="cursor-help text-gray-400" title="Quantidade de usuários do grupo NEO logados no exato momento de maior pico do período.">ⓘ</span>
            </h3>
            <p className="text-4xl font-bold text-[#C261FA] mt-2">{data?.neoNoPicoRaw || 0}</p>
          </div>
          <div className="mt-4">
            <p className="text-[10px] text-gray-400 uppercase font-semibold">Usuários NEO na hora do pico</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
              % NEO no Pico (UAU)
              <span className="cursor-help text-gray-400" title="A fatia que os usuários NEO representaram em relação ao total de logados no pico.">ⓘ</span>
            </h3>
            <p className="text-4xl font-bold text-gray-800 mt-2">
              {(data?.percentualNeo || 0).toFixed(2).replace('.', ',')}%
            </p>
          </div>
          <div className="mt-4">
            <p className="text-[10px] text-gray-400 uppercase font-semibold">Fatia da NEO no pico</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 relative group flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1">
              Sienge no Período
              <span className="cursor-help text-gray-400" title="Soma de todos os usuários únicos que acessaram o Sienge pelo menos uma vez no período filtrado.">ⓘ</span>
            </h3>
            <p className="text-4xl font-bold text-[#02D95F] mt-2">{data?.siengePicoDia || 0}</p>
          </div>
          <div className="mt-4">
            <p className="text-xs text-gray-500 mb-1">
              NEO Sienge: <span className="font-bold text-[#C261FA]">{data?.siengeNeo || 0}</span>
            </p>
            <p className="text-[10px] text-gray-400 uppercase font-semibold">Usuários únicos no período</p>
          </div>
        </div>

      </div>

      {/* GRÁFICOS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div className="lg:col-span-2 bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-sm font-bold text-gray-800 mb-1">Curva de Acesso (UAU)</h3>
          <p className="text-xs text-gray-500 mb-4">
            Distribuição de usuários únicos por hora do dia (dados agrupados do período filtrado).
          </p>
          <div className="h-72 w-full">
            {data?.acessosPorHoraUau?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.acessosPorHoraUau}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis 
                    dataKey="hora" 
                    tickFormatter={(val: any) => val !== undefined ? `${val}h` : ''} 
                    ticks={[0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]} 
                  />
                  <YAxis />
                  <Tooltip labelFormatter={(val: any) => val !== undefined ? `Horário: ${val}:00` : ''} />
                  <Line type="monotone" dataKey="total" stroke="#1A6EE8" strokeWidth={3} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-sm text-gray-400">
                <span>Nenhum dado no período selecionado.</span>
                <span className="text-xs mt-1">Clique em "Sincronizar UAU" para importar os dados recentes.</span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-sm font-bold text-gray-800 mb-1">Acessos por Dia (UAU)</h3>
          <p className="text-xs text-gray-500 mb-4">
            Volume de usuários únicos que acessaram o sistema em cada dia do período.
          </p>
          <div className="h-72 w-full">
            {data?.acessosPorDiaUau?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.acessosPorDiaUau}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis 
                    dataKey="dia" 
                    tickFormatter={(val: any) => {
                      if (!val) return '';
                      const strVal = String(val);
                      const [ano, mes, dia] = strVal.split('-');
                      return `${dia}/${mes}`;
                    }} 
                  />
                  <YAxis />
                  <Tooltip labelFormatter={(val: any) => {
                    if (!val) return '';
                    const strVal = String(val);
                    const [ano, mes, dia] = strVal.split('-');
                    return `${dia}/${mes}/${ano}`;
                  }} />
                  <Bar dataKey="total" fill="#D97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-sm text-gray-400">
                <span>Nenhum dado no período selecionado.</span>
                <span className="text-xs mt-1">Clique em "Sincronizar UAU" para importar os dados recentes.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}