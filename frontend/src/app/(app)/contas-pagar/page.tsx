"use client";

import React, { useCallback, useEffect, useState } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

// --- TIPAGENS ---
type ContaOficial = {
  id: number;
  origem: string;
  fornecedorNome: string;
  valor: number;
  dataVencimento: string;
  status: string;
};

type LoteExtracao = {
  id: string;
  origem: string;
  dataHora: string;
  status: string;
  totalRecords: number;
};

type RegistroStaging = {
  id: string;
  dadosBrutos: any;
  status: string;
  createdAt: string;
};

type ApiIntegration = {
  id: number;
  name: string;
  host: string;
  configuracaoExtracao?: {
    idConsulta?: string;
    parametros?: any;
  };
};

function authHeaders(): Record<string, string> {
  const token = window.localStorage.getItem("tm_access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function ContasPagarPage() {
  // ESTADOS GERAIS
  const [activeTab, setActiveTab] = useState<"oficial" | "extracao">("oficial");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // ==========================================
  // ESTADOS DA ABA 1: TÍTULOS OFICIAIS (INTACTO)
  // ==========================================
  const [contas, setContas] = useState<ContaOficial[]>([]);
  
  const loadContas = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/contas-pagar`, { headers: authHeaders() });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setContas(Array.isArray(data) ? data : (data.data || []));
    } catch {
      showToast("Erro ao carregar contas oficiais.", "error");
    }
  }, [showToast]);

  // ==========================================
  // ESTADOS DA ABA 2: EXTRAÇÃO E LOTES (ATUALIZADO)
  // ==========================================
  const [integrations, setIntegrations] = useState<ApiIntegration[]>([]);
  const [lotes, setLotes] = useState<LoteExtracao[]>([]);
  
  const [selectedIntegrationId, setSelectedIntegrationId] = useState<string>("");
  const [extracting, setExtracting] = useState<boolean>(false);

  // Filtro de Lote e Grid
  const [selectedLoteId, setSelectedLoteId] = useState<string>("");
  const [registrosLote, setRegistrosLote] = useState<RegistroStaging[]>([]);
  const [loadingRegistros, setLoadingRegistros] = useState<boolean>(false);

  // Modal de Configuração (INTACTO)
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [configData, setConfigData] = useState({ idConsulta: "", parametros: "{}" });

  const loadIntegrations = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api-integrations`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Erro na requisição");
      const data = await res.json();
      const integrationsArray = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
      setIntegrations(integrationsArray);
    } catch (error) {
      showToast("Erro ao carregar integrações.", "error");
      setIntegrations([]);
    }
  }, [showToast]);

  // Busca os Lotes em vez do Staging solto
  const loadLotes = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/extracao/lotes`, { headers: authHeaders() });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLotes(Array.isArray(data) ? data : (data.data || []));
    } catch {
      showToast("Erro ao carregar lotes de extração.", "error");
    }
  }, [showToast]);

  // CARREGAMENTO INICIAL
  useEffect(() => {
    Promise.all([loadContas(), loadLotes(), loadIntegrations()]).finally(() => setLoading(false));
  }, [loadContas, loadLotes, loadIntegrations]);

  // BUSCAR REGISTROS QUANDO UM LOTE É SELECIONADO
  useEffect(() => {
    if (!selectedLoteId) {
      setRegistrosLote([]);
      return;
    }

    setLoadingRegistros(true);
    fetch(`${API_BASE_URL}/extracao/lotes/${selectedLoteId}/registros`, { headers: authHeaders() })
      .then((res) => res.json())
      .then((data) => setRegistrosLote(Array.isArray(data) ? data : (data.data || [])))
      .catch(() => showToast("Erro ao carregar registros do lote.", "error"))
      .finally(() => setLoadingRegistros(false));
  }, [selectedLoteId, showToast]);

  // AÇÕES DE EXTRAÇÃO E CONFIGURAÇÃO (INTACTO / ADAPTADO)
  const handleOpenConfig = () => {
    const selected = integrations.find((i) => String(i.id) === selectedIntegrationId);
    if (selected) {
      setConfigData({
        idConsulta: selected.configuracaoExtracao?.idConsulta || "",
        parametros: JSON.stringify(selected.configuracaoExtracao?.parametros || {}, null, 2),
      });
      setConfigModalOpen(true);
    }
  };

  const handleSaveConfig = async () => {
    try {
      let parsedParams = {};
      try {
        parsedParams = JSON.parse(configData.parametros || "{}");
      } catch (e) {
        return showToast("Os parâmetros devem ser um JSON válido.", "error");
      }

      const payload = {
        configuracaoExtracao: {
          idConsulta: configData.idConsulta,
          parametros: parsedParams,
        },
      };
      
      const res = await fetch(`${API_BASE_URL}/api-integrations/${selectedIntegrationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error();
      showToast("Configuração salva com sucesso!", "success");
      setConfigModalOpen(false);
      void loadIntegrations();
    } catch {
      showToast("Erro ao salvar a configuração.", "error");
    }
  };

  const handleExtract = async () => {
    if (!selectedIntegrationId) return showToast("Selecione uma API primeiro.", "error");
    
    setExtracting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/extracao/executar`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ apiIntegrationId: Number(selectedIntegrationId) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Erro na extração");
      
      showToast(data.message || "Lote extraído com sucesso!", "success");
      void loadLotes(); // Recarrega a lista de lotes
    } catch (err: any) {
      showToast(err.message || "Erro ao extrair os dados.", "error");
    } finally {
      setExtracting(false);
    }
  };

  // Lógica para extrair colunas dinâmicas baseadas no JSON
  const colunasDinamicas = registrosLote.length > 0 && registrosLote[0].dadosBrutos 
    ? Object.keys(registrosLote[0].dadosBrutos) 
    : [];

  if (loading) return <div className="p-6 text-center text-gray-500">Carregando painel...</div>;

  return (
    <section className="p-6 max-w-7xl mx-auto">
      {/* TOAST */}
      {toast && (
        <div className={`fixed top-4 right-4 z-[100] flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg transition-all animate-in slide-in-from-top-2 ${toast.type === "success" ? "bg-green-600" : "bg-red-600"}`}>
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      )}

      {/* HEADER E ABAS */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-[#191A1C] tracking-tight">Contas a Pagar</h1>
        <p className="text-sm text-[#6B7280] mt-0.5">Gerencie os títulos oficiais e importe dados de ERPs.</p>
        
        <div className="flex border-b border-gray-200 mt-6">
          <button
            onClick={() => setActiveTab("oficial")}
            className={`py-3 px-6 text-sm font-medium border-b-2 transition-colors ${activeTab === "oficial" ? "border-[#1A6EE8] text-[#1A6EE8]" : "border-transparent text-gray-500 hover:text-gray-700"}`}
          >
            Títulos Oficiais
          </button>
          <button
            onClick={() => setActiveTab("extracao")}
            className={`py-3 px-6 text-sm font-medium border-b-2 transition-colors ${activeTab === "extracao" ? "border-[#1A6EE8] text-[#1A6EE8]" : "border-transparent text-gray-500 hover:text-gray-700"}`}
          >
            Extração & Tratamento
          </button>
        </div>
      </div>

      {/* ========================================== */}
      {/* CONTEÚDO DA ABA 1: OFICIAL (INTACTO)       */}
      {/* ========================================== */}
      {activeTab === "oficial" && (
        <div className="animate-in fade-in">
          <div className="flex justify-end mb-4">
             <button className="bg-[#1A6EE8] text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#1656C0] transition-colors">
               + Novo Título Manual
             </button>
          </div>
          <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                  <th className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase">Origem</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase">Fornecedor</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase">Vencimento</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase">Valor</th>
                  <th className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E4E7]">
                {contas.map((conta) => (
                  <tr key={conta.id} className="hover:bg-[#F9FAFB]/60 transition-colors">
                    <td className="px-5 py-4 text-xs font-bold text-gray-500">{conta.origem}</td>
                    <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">{conta.fornecedorNome}</td>
                    <td className="px-5 py-4 text-sm text-[#6B7280]">{new Date(conta.dataVencimento).toLocaleDateString("pt-BR")}</td>
                    <td className="px-5 py-4 text-sm font-bold text-[#191A1C]">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(conta.valor)}
                    </td>
                    <td className="px-5 py-4">
                      <span className={`px-2 py-1 rounded text-xs font-bold ${conta.status === 'Pago' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                        {conta.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {contas.length === 0 && (
                  <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">Nenhum título oficial cadastrado.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* CONTEÚDO DA ABA 2: EXTRAÇÃO E LOTES        */}
      {/* ========================================== */}
      {activeTab === "extracao" && (
        <div className="animate-in fade-in">
          {/* Painel de Controle de Extração */}
          <div className="bg-white p-4 rounded-xl border border-[#E2E4E7] shadow-sm mb-6 flex flex-col md:flex-row items-end gap-4">
            <div className="flex-1 w-full">
              <label className="block text-xs font-semibold text-gray-600 mb-1">Selecione a Integração de Origem</label>
              <select
                value={selectedIntegrationId}
                onChange={(e) => setSelectedIntegrationId(e.target.value)}
                className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20"
              >
                <option value="">-- Escolha uma API cadastrada --</option>
                {Array.isArray(integrations) && integrations.map((api) => (
                  <option key={api.id} value={api.id}>{api.name}</option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 w-full md:w-auto">
              <button
                onClick={handleOpenConfig}
                disabled={!selectedIntegrationId}
                className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                ⚙️ Configurar Parâmetros
              </button>
              
              <button
                onClick={handleExtract}
                disabled={!selectedIntegrationId || extracting}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1A6EE8] rounded-lg hover:bg-[#1656C0] disabled:opacity-50 whitespace-nowrap transition-colors flex items-center gap-2"
              >
                {extracting ? 'Extraindo...' : '▶ Executar Extração'}
              </button>
            </div>
          </div>

          {/* FILTRO DE LOTE */}
          <div className="bg-white p-4 rounded-xl border border-[#E2E4E7] shadow-sm mb-4">
            <label className="block text-xs font-semibold text-gray-600 mb-1">Filtrar por Lote Extraído</label>
            <select
              value={selectedLoteId}
              onChange={(e) => setSelectedLoteId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:border-[#1A6EE8] focus:outline-none"
            >
              <option value="">-- Selecione um Lote para visualizar os dados --</option>
              {lotes.map((lote) => (
                <option key={lote.id} value={lote.id}>
                  {new Date(lote.dataHora).toLocaleString("pt-BR")} - {lote.origem} ({lote.totalRecords} registros)
                </option>
              ))}
            </select>
          </div>

          {/* GRID DE DADOS DO LOTE SELECIONADO */}
          {selectedLoteId && (
            <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden flex flex-col">
              <div className="bg-[#F9FAFB] border-b px-5 py-3 flex justify-between items-center">
                <span className="text-sm font-semibold text-gray-700">Dados do Lote</span>
                {/* Botão para processar o lote (você precisará criar a rota no backend) */}
                <button className="bg-green-600 text-white px-4 py-1.5 rounded-lg text-xs font-semibold hover:bg-green-700 transition-colors">
                  ✅ Aprovar Lote Inteiro
                </button>
              </div>
              
              <div className="overflow-x-auto max-h-[60vh]">
                {loadingRegistros ? (
                  <div className="p-12 text-center text-gray-500">Buscando registros...</div>
                ) : registrosLote.length === 0 ? (
                  <div className="p-12 text-center text-gray-500">Nenhum registro encontrado neste lote.</div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-[#F9FAFB] shadow-sm z-10">
                      <tr className="border-b border-[#E2E4E7]">
                        {/* Colunas Dinâmicas baseadas no JSON */}
                        {colunasDinamicas.map((coluna) => (
                          <th key={coluna} className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase whitespace-nowrap">
                            {coluna}
                          </th>
                        ))}
                        <th className="px-5 py-3.5 text-xs font-semibold text-[#6B7280] uppercase text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E4E7]">
                      {registrosLote.map((reg) => (
                        <tr key={reg.id} className="hover:bg-[#F9FAFB]/60 transition-colors">
                          {/* Renderização dos dados brutos do JSON */}
                          {colunasDinamicas.map((coluna) => {
                            const valor = reg.dadosBrutos[coluna];
                            const texto = typeof valor === 'object' && valor !== null 
                              ? JSON.stringify(valor) 
                              : String(valor ?? '');

                            return (
                              <td key={coluna} className="px-5 py-4 text-sm text-[#191A1C] whitespace-nowrap">
                                {texto}
                              </td>
                            );
                          })}
                          <td className="px-5 py-4 text-right">
                            <span className={`px-2 py-1 rounded text-xs font-bold ${reg.status === 'PENDENTE' ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>
                              {reg.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL 2: CONFIGURAÇÃO DE PARÂMETROS (INTACTO)*/}
      {/* ========================================== */}
      {configModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#191A1C]/50 backdrop-blur-xs" onClick={() => setConfigModalOpen(false)} />
          <div className="relative z-50 w-full max-w-lg rounded-xl bg-white shadow-2xl overflow-hidden border border-[#E2E4E7] flex flex-col">
            <div className="flex items-center justify-between border-b px-6 py-4 bg-[#F9FAFB]">
              <h2 className="text-base font-bold text-[#191A1C]">Configurar Extração</h2>
              <button onClick={() => setConfigModalOpen(false)} className="text-gray-500 hover:text-black">✕</button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">ID da Consulta (UAU)</label>
                <input
                  type="text"
                  value={configData.idConsulta}
                  onChange={(e) => setConfigData({ ...configData, idConsulta: e.target.value })}
                  placeholder="Ex: 12345"
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm focus:border-[#1A6EE8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Parâmetros (JSON)</label>
                <textarea
                  value={configData.parametros}
                  onChange={(e) => setConfigData({ ...configData, parametros: e.target.value })}
                  rows={6}
                  className="w-full border border-gray-300 rounded-lg p-2.5 text-sm font-mono bg-gray-50 focus:border-[#1A6EE8] focus:outline-none"
                  placeholder='{ "dataInicio": "2024-01-01" }'
                />
              </div>
            </div>

            <div className="border-t px-6 py-4 bg-[#F9FAFB] flex justify-end gap-3">
              <button onClick={() => setConfigModalOpen(false)} className="px-4 py-2 text-sm font-medium border rounded-lg hover:bg-gray-100">Cancelar</button>
              <button onClick={handleSaveConfig} className="px-4 py-2 text-sm font-semibold text-white bg-[#1A6EE8] rounded-lg hover:bg-[#1656C0]">Salvar Configuração</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}