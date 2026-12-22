"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ApiIntegration } from "@/types/api-integration";
import type {
  VinculoAnexoLote,
  VinculoAnexo,
  VinculoAnexoDepara,
  VinculoAnexoLog,
  CreateDeparaPayload,
} from "@/types/vinculo-anexo";
import { vinculoAnexoApi } from "@/lib/api/vinculo-anexo";
import { apiIntegrationsApi } from "@/lib/api/api-integrations";

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmtDH = (v: string) => new Date(v).toLocaleString("pt-BR");

const inputClass =
  "mt-1.5 w-full rounded-lg border border-[#E2E4E7] bg-white px-3.5 py-2.5 text-sm text-[#191A1C] placeholder:text-[#9A9B9E] transition focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20";
const labelClass = "block text-xs font-semibold uppercase tracking-wider text-[#6B7280]";

const STATUS_LOTE: Record<string, string> = {
  PENDENTE: "bg-orange-100 text-orange-700",
  PROCESSANDO: "bg-blue-100 text-blue-700",
  AGUARDANDO_ANALISE: "bg-yellow-100 text-yellow-700",
  AGUARDANDO_ENVIO: "bg-purple-100 text-purple-700",
  CONCLUIDO: "bg-green-100 text-green-700",
  CONCLUIDO_COM_ERROS: "bg-orange-100 text-orange-700",
  ERRO: "bg-red-100 text-red-700",
};

const STATUS_REG: Record<string, string> = {
  PENDENTE: "bg-orange-100 text-orange-700",
  AGUARDANDO_ANALISE: "bg-yellow-100 text-yellow-700",
  BAIXADO: "bg-blue-100 text-blue-700",
  ENVIADO: "bg-green-100 text-green-700",
  ERRO: "bg-red-100 text-red-700",
};

const NIVEL_LOG: Record<string, string> = {
  INFO: "bg-blue-50 text-blue-700",
  WARN: "bg-yellow-50 text-yellow-700",
  ERROR: "bg-red-50 text-red-700",
};

function Badge({ status, mapa }: { status: string; mapa: Record<string, string> }) {
  return (
    <span className={`px-2 py-1 rounded text-xs font-bold ${mapa[status] ?? "bg-gray-100 text-gray-700"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

function Toast({ message, type }: { message: string; type: "success" | "error" }) {
  return (
    <div
      className={`fixed top-5 right-5 z-[100] flex items-center gap-3 rounded-xl px-5 py-3.5 shadow-lg text-sm font-medium text-white ${
        type === "success" ? "bg-[#02D95F]" : "bg-[#E53E3E]"
      }`}
    >
      {type === "success" ? "✓" : "✕"} {message}
    </div>
  );
}

function ModalBase({
  open, onClose, title, children, wide,
}: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" className={`w-full rounded-2xl bg-white shadow-xl ${wide ? "max-w-2xl" : "max-w-lg"}`}>
        <div className="flex items-center justify-between border-b border-[#E2E4E7] px-6 py-4">
          <h2 className="text-base font-bold text-[#191A1C]">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F0F4F8]">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ─── Wizard steps ────────────────────────────────────────────────────────────

type Etapa = 1 | 2 | 3 | 4 | 5;

const ETAPAS = [
  { n: 1, label: "Origem" },
  { n: 2, label: "Extração" },
  { n: 3, label: "De-Para" },
  { n: 4, label: "Destino" },
  { n: 5, label: "Envio" },
] as const;

// ─── Page ────────────────────────────────────────────────────────────────────

type Aba = "wizard" | "historico" | "depara";

export default function VinculoAnexoPage() {
  const isAdmin = useSyncExternalStore(
    () => () => {},
    () => window.localStorage.getItem("tm_role") === "ADMIN",
    () => false,
  );
  const isEdit = useSyncExternalStore(
    () => () => {},
    () => ["ADMIN", "EDIT"].includes(window.localStorage.getItem("tm_role") ?? ""),
    () => false,
  );

  const [aba, setAba] = useState<Aba>("wizard");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // integrações disponíveis (carregadas uma vez)
  const [apis, setApis] = useState<ApiIntegration[]>([]);
  useEffect(() => {
    apiIntegrationsApi.list({ limit: 100 })
      .then((r) => setApis(r.data))
      .catch(() => {/* silencioso */});
  }, []);

  // ══════════════════════════════════════════════════════════════════════
  // WIZARD
  // ══════════════════════════════════════════════════════════════════════

  const [etapa, setEtapa] = useState<Etapa>(1);
  const [loteAtivo, setLoteAtivo] = useState<VinculoAnexoLote | null>(null);

  // etapa 1 — origem
  const [origemTipo, setOrigemTipo] = useState<"UAU" | "SIENGE" | "EXCEL">("UAU");
  const [apiOrigemId, setApiOrigemId] = useState("");
  const [entidade, setEntidade] = useState("PROCESSO");
  // UAU
  const [idConsulta, setIdConsulta] = useState("");
  const [parametrosUau, setParametrosUau] = useState("");
  // Sienge
  const [billIds, setBillIds] = useState("");
  // Excel
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // etapa 2 — resultado extração
  const [registros, setRegistros] = useState<VinculoAnexo[]>([]);
  const [regTotal, setRegTotal] = useState(0);
  const [regPage, setRegPage] = useState(1);
  const [regTotalPages, setRegTotalPages] = useState(1);
  const [extraindo, setExtraindo] = useState(false);
  const [extrError, setExtrError] = useState<string | null>(null);

  // etapa 3 — depara
  const [deparas, setDeparas] = useState<VinculoAnexoDepara[]>([]);
  const [aplicando, setAplicando] = useState(false);
  const [deparaAplicado, setDeparaAplicado] = useState(false);
  // modal novo depara inline
  const [modalDepara, setModalDepara] = useState(false);
  const [editingDepara, setEditingDepara] = useState<VinculoAnexoDepara | null>(null);
  const [deparaForm, setDeparaForm] = useState<CreateDeparaPayload>({
    entidade: "PROCESSO", origem: "UAU", destino: "SIENGE", campo: "", valorOrigem: "", valorDestino: "",
  });
  const [deparaSaving, setDeparaSaving] = useState(false);
  const [deparaFormError, setDeparaFormError] = useState<string | null>(null);
  const [deletandoDepara, setDeletandoDepara] = useState<VinculoAnexoDepara | null>(null);

  // etapa 4 — destino
  const [destinoTipo, setDestinoTipo] = useState<"UAU" | "SIENGE">("SIENGE");
  const [apiDestinoId, setApiDestinoId] = useState("");

  // etapa 5 — resultado envio
  const [enviando, setEnviando] = useState(false);
  const [envioResultado, setEnvioResultado] = useState<{ message: string; enviados: number; erros: number; status: string } | null>(null);
  const [logs, setLogs] = useState<VinculoAnexoLog[]>([]);

  // ── carregar registros do lote ativo
  const carregarRegistros = useCallback(async (loteId: string, page = 1) => {
    try {
      const r = await vinculoAnexoApi.listarRegistros(loteId, { page, limit: 20 });
      setRegistros(r.data);
      setRegTotal(r.total);
      setRegPage(r.page);
      setRegTotalPages(r.totalPages);
    } catch {/* silencioso */}
  }, []);

  const carregarDeparas = useCallback(async () => {
    if (!loteAtivo) return;
    const d = await vinculoAnexoApi.listarDepara({ origem: loteAtivo.origem, destino: loteAtivo.destino });
    setDeparas(d);
  }, [loteAtivo]);

  useEffect(() => {
    if (etapa === 2 && loteAtivo) void carregarRegistros(loteAtivo.id, regPage);
  }, [etapa, loteAtivo, regPage, carregarRegistros]);

  useEffect(() => {
    if (etapa === 3 && loteAtivo) void carregarDeparas();
  }, [etapa, loteAtivo, carregarDeparas]);

  // ── extrair (etapas 1→2)
  async function executarExtracao() {
    setExtraindo(true);
    setExtrError(null);
    try {
      if (origemTipo === "EXCEL") {
        if (!excelFile) throw new Error("Selecione um arquivo Excel.");
        const fd = new FormData();
        fd.append("file", excelFile);
        fd.append("destino", destinoTipo);
        fd.append("entidade", entidade);
        if (apiDestinoId) fd.append("apiIntegrationDestinoId", apiDestinoId);
        const r = await vinculoAnexoApi.importarExcel(fd);
        const lote = await vinculoAnexoApi.buscarLote(r.loteId);
        setLoteAtivo(lote);
      } else {
        let parametros: Record<string, unknown> | undefined;
        if (origemTipo === "UAU" && parametrosUau.trim()) {
          try { parametros = JSON.parse(parametrosUau) as Record<string, unknown>; }
          catch { throw new Error("Parâmetros UAU devem ser JSON válido."); }
        }
        if (origemTipo === "SIENGE") {
          const ids = billIds.split(",").map((s) => Number(s.trim())).filter(Boolean);
          if (!ids.length) throw new Error("Informe ao menos um Bill ID.");
          parametros = { billIds: ids };
        }
        const r = await vinculoAnexoApi.extrair({
          apiIntegrationOrigemId: Number(apiOrigemId),
          apiIntegrationDestinoId: Number(apiDestinoId) || 0,
          entidade,
          idConsulta: origemTipo === "UAU" ? (idConsulta || undefined) : undefined,
          parametros,
        });
        setLoteAtivo(r.lote);
      }
      setEtapa(2);
    } catch (err) {
      setExtrError(err instanceof Error ? err.message : "Erro na extração.");
    } finally {
      setExtraindo(false);
    }
  }

  // ── aplicar depara (etapa 3)
  async function executarDepara() {
    if (!loteAtivo) return;
    setAplicando(true);
    try {
      const r = await vinculoAnexoApi.aplicarDepara(loteAtivo.id);
      showToast(r.message, "success");
      setDeparaAplicado(true);
      // atualiza lote
      const lote = await vinculoAnexoApi.buscarLote(loteAtivo.id);
      setLoteAtivo(lote);
      await carregarRegistros(loteAtivo.id, 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro ao aplicar depara.", "error");
    } finally {
      setAplicando(false);
    }
  }

  // ── enviar (etapa 5)
  async function executarEnvio() {
    if (!loteAtivo) return;
    setEnviando(true);
    setEnvioResultado(null);
    try {
      const r = await vinculoAnexoApi.enviarLote(loteAtivo.id, {
        apiIntegrationOrigemId: Number(apiOrigemId),
        apiIntegrationDestinoId: Number(apiDestinoId),
      });
      setEnvioResultado(r);
      const lote = await vinculoAnexoApi.buscarLote(loteAtivo.id);
      setLoteAtivo(lote);
      const ls = await vinculoAnexoApi.listarLogs(loteAtivo.id);
      setLogs(ls);
      showToast(r.message, r.erros === 0 ? "success" : "error");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro no envio.", "error");
    } finally {
      setEnviando(false);
    }
  }

  function resetarWizard() {
    setEtapa(1);
    setLoteAtivo(null);
    setOrigemTipo("UAU");
    setApiOrigemId("");
    setApiDestinoId("");
    setEntidade("PROCESSO");
    setIdConsulta("");
    setParametrosUau("");
    setBillIds("");
    setExcelFile(null);
    if (fileRef.current) fileRef.current.value = "";
    setRegistros([]);
    setDeparas([]);
    setDeparaAplicado(false);
    setEnvioResultado(null);
    setLogs([]);
    setExtrError(null);
  }

  // ── modal depara inline
  function abrirModalDepara(item?: VinculoAnexoDepara) {
    if (item) {
      setEditingDepara(item);
      setDeparaForm({ entidade: item.entidade, origem: item.origem, destino: item.destino, campo: item.campo, valorOrigem: item.valorOrigem, valorDestino: item.valorDestino });
    } else {
      setEditingDepara(null);
      setDeparaForm({
        entidade,
        origem: loteAtivo?.origem ?? origemTipo,
        destino: loteAtivo?.destino ?? destinoTipo,
        campo: "", valorOrigem: "", valorDestino: "",
      });
    }
    setDeparaFormError(null);
    setModalDepara(true);
  }

  async function salvarDepara() {
    setDeparaSaving(true);
    setDeparaFormError(null);
    try {
      if (editingDepara) {
        await vinculoAnexoApi.atualizarDepara(editingDepara.id, deparaForm);
      } else {
        await vinculoAnexoApi.criarDepara(deparaForm);
      }
      setModalDepara(false);
      showToast(editingDepara ? "Depara atualizado." : "Depara criado.", "success");
      await carregarDeparas();
    } catch (err) {
      setDeparaFormError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setDeparaSaving(false);
    }
  }

  async function excluirDepara(id: number) {
    try {
      await vinculoAnexoApi.excluirDepara(id);
      setDeletandoDepara(null);
      showToast("Depara excluído.", "success");
      await carregarDeparas();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro.", "error");
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // HISTÓRICO
  // ══════════════════════════════════════════════════════════════════════

  const [lotes, setLotes] = useState<VinculoAnexoLote[]>([]);
  const [loteTotal, setLoteTotal] = useState(0);
  const [lotePage, setLotePage] = useState(1);
  const [loteTotalPages, setLoteTotalPages] = useState(1);
  const [loteLoading, setLoteLoading] = useState(false);
  const [loteError, setLoteError] = useState<string | null>(null);
  const [loteDetalhe, setLoteDetalhe] = useState<{ lote: VinculoAnexoLote; regs: VinculoAnexo[]; logs: VinculoAnexoLog[] } | null>(null);
  const [deletandoLote, setDeletandoLote] = useState<VinculoAnexoLote | null>(null);

  const carregarLotes = useCallback(async () => {
    setLoteLoading(true);
    try {
      const r = await vinculoAnexoApi.listarLotes({ page: lotePage, limit: 10 });
      setLotes(r.data);
      setLoteTotal(r.total);
      setLoteTotalPages(r.totalPages);
      setLoteError(null);
    } catch (err) {
      setLoteError(err instanceof Error ? err.message : "Erro.");
    } finally {
      setLoteLoading(false);
    }
  }, [lotePage]);

  useEffect(() => {
    if (aba !== "historico") return;
    const t = setTimeout(() => void carregarLotes(), 300);
    return () => clearTimeout(t);
  }, [aba, carregarLotes]);

  async function abrirDetalhe(lote: VinculoAnexoLote) {
    const [regs, logsData] = await Promise.all([
      vinculoAnexoApi.listarRegistros(lote.id, { limit: 50 }),
      vinculoAnexoApi.listarLogs(lote.id),
    ]);
    setLoteDetalhe({ lote, regs: regs.data, logs: logsData });
  }

  async function deletarLote(id: string) {
    try {
      await vinculoAnexoApi.deletarLote(id);
      setDeletandoLote(null);
      setLoteDetalhe(null);
      showToast("Lote excluído.", "success");
      void carregarLotes();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro.", "error");
    }
  }

  // ══════════════════════════════════════════════════════════════════════
  // ABA DEPARA (gestão global)
  // ══════════════════════════════════════════════════════════════════════

  const [todasDeparas, setTodasDeparas] = useState<VinculoAnexoDepara[]>([]);
  const [deparaLoading, setDeparaLoading] = useState(false);
  const [deparaGlobalError, setDeparaGlobalError] = useState<string | null>(null);

  const carregarTodasDeparas = useCallback(async () => {
    setDeparaLoading(true);
    try {
      const r = await vinculoAnexoApi.listarDepara({});
      setTodasDeparas(r);
      setDeparaGlobalError(null);
    } catch (err) {
      setDeparaGlobalError(err instanceof Error ? err.message : "Erro.");
    } finally {
      setDeparaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (aba !== "depara") return;
    const t = setTimeout(() => void carregarTodasDeparas(), 300);
    return () => clearTimeout(t);
  }, [aba, carregarTodasDeparas]);

  const [modalDeparaGlobal, setModalDeparaGlobal] = useState(false);
  const [editingDeparaGlobal, setEditingDeparaGlobal] = useState<VinculoAnexoDepara | null>(null);
  const [deparaGlobalForm, setDeparaGlobalForm] = useState<CreateDeparaPayload>({
    entidade: "PROCESSO", origem: "UAU", destino: "SIENGE", campo: "", valorOrigem: "", valorDestino: "",
  });
  const [deparaGlobalSaving, setDeparaGlobalSaving] = useState(false);
  const [deparaGlobalFormError, setDeparaGlobalFormError] = useState<string | null>(null);
  const [deletandoDeparaGlobal, setDeletandoDeparaGlobal] = useState<VinculoAnexoDepara | null>(null);

  function abrirModalDeparaGlobal(item?: VinculoAnexoDepara) {
    if (item) {
      setEditingDeparaGlobal(item);
      setDeparaGlobalForm({ entidade: item.entidade, origem: item.origem, destino: item.destino, campo: item.campo, valorOrigem: item.valorOrigem, valorDestino: item.valorDestino });
    } else {
      setEditingDeparaGlobal(null);
      setDeparaGlobalForm({ entidade: "PROCESSO", origem: "UAU", destino: "SIENGE", campo: "", valorOrigem: "", valorDestino: "" });
    }
    setDeparaGlobalFormError(null);
    setModalDeparaGlobal(true);
  }

  async function salvarDeparaGlobal() {
    setDeparaGlobalSaving(true);
    setDeparaGlobalFormError(null);
    try {
      if (editingDeparaGlobal) {
        await vinculoAnexoApi.atualizarDepara(editingDeparaGlobal.id, deparaGlobalForm);
      } else {
        await vinculoAnexoApi.criarDepara(deparaGlobalForm);
      }
      setModalDeparaGlobal(false);
      showToast(editingDeparaGlobal ? "Depara atualizado." : "Depara criado.", "success");
      void carregarTodasDeparas();
    } catch (err) {
      setDeparaGlobalFormError(err instanceof Error ? err.message : "Erro.");
    } finally {
      setDeparaGlobalSaving(false);
    }
  }

  async function excluirDeparaGlobal(id: number) {
    try {
      await vinculoAnexoApi.excluirDepara(id);
      setDeletandoDeparaGlobal(null);
      showToast("Depara excluído.", "success");
      void carregarTodasDeparas();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro.", "error");
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  const apisUau = apis.filter((a) => (a as ApiIntegration & { tipoErp?: string }).tipoErp === "UAU" || a.name.toUpperCase().includes("UAU"));
  const apisSienge = apis.filter((a) => (a as ApiIntegration & { tipoErp?: string }).tipoErp === "SIENGE" || a.name.toUpperCase().includes("SIENGE"));
  const apisOrigem = origemTipo === "UAU" ? apisUau : origemTipo === "SIENGE" ? apisSienge : [];
  const apisDestino = destinoTipo === "UAU" ? apisUau : apisSienge;

  const deparaForm_campos = ["Empresa_arq", "Obra", "UsrCad_arq", "Caminho_arq", "billId", "outro"];

  return (
    <section className="p-6 max-w-7xl mx-auto">
      {toast && <Toast message={toast.message} type={toast.type} />}

      {/* cabeçalho */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#191A1C] tracking-tight">Vinculo de Anexos</h1>
          <p className="text-sm text-[#6B7280] mt-0.5">Migração de anexos entre ERPs (UAU ↔ Sienge) e via planilha.</p>
        </div>
        {aba === "depara" && isAdmin && (
          <button type="button" onClick={() => abrirModalDeparaGlobal()}
            className="inline-flex items-center rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0]">
            + Novo De-Para
          </button>
        )}
      </div>

      {/* abas principais */}
      <div className="flex border-b border-gray-200 mb-6">
        {([["wizard", "Nova Migração"], ["historico", "Histórico"], ["depara", "De-Para"]] as const).map(([key, label]) => (
          <button key={key} type="button" onClick={() => setAba(key)}
            className={`py-3 px-6 text-sm font-medium border-b-2 transition-colors ${aba === key ? "border-[#1A6EE8] text-[#1A6EE8]" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            {label}
          </button>
        ))}
      </div>

      {/* ═══ ABA WIZARD ══════════════════════════════════════════════════════ */}
      {aba === "wizard" && (
        <div>
          {/* stepper */}
          <div className="flex items-center gap-0 mb-8 overflow-x-auto">
            {ETAPAS.map((e, i) => (
              <React.Fragment key={e.n}>
                <div className={`flex items-center gap-2 shrink-0 ${etapa === e.n ? "text-[#1A6EE8]" : etapa > e.n ? "text-[#02D95F]" : "text-[#9A9B9E]"}`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold border-2 ${etapa === e.n ? "border-[#1A6EE8] bg-[#1A6EE8] text-white" : etapa > e.n ? "border-[#02D95F] bg-[#02D95F] text-white" : "border-[#E2E4E7] bg-white"}`}>
                    {etapa > e.n ? "✓" : e.n}
                  </span>
                  <span className="text-xs font-semibold hidden sm:block">{e.label}</span>
                </div>
                {i < ETAPAS.length - 1 && <div className="flex-1 h-px bg-[#E2E4E7] mx-2 min-w-[16px]" />}
              </React.Fragment>
            ))}
          </div>

          {/* ── Etapa 1: Origem ──────────────────────────────────────────────── */}
          {etapa === 1 && (
            <div className="max-w-xl">
              <h2 className="text-base font-bold text-[#191A1C] mb-4">Etapa 1 — Origem dos dados</h2>

              <div className="space-y-4">
                <div>
                  <label className={labelClass} htmlFor="origemTipo">Tipo de origem</label>
                  <div className="mt-2 flex gap-3 flex-wrap">
                    {(["UAU", "SIENGE", "EXCEL"] as const).map((t) => (
                      <button key={t} type="button"
                        onClick={() => { setOrigemTipo(t); setApiOrigemId(""); }}
                        className={`rounded-lg border-2 px-5 py-2.5 text-sm font-semibold transition ${origemTipo === t ? "border-[#1A6EE8] bg-[#1A6EE8]/10 text-[#1A6EE8]" : "border-[#E2E4E7] text-[#6B7280] hover:border-[#1A6EE8]/40"}`}>
                        {t === "EXCEL" ? "Planilha Excel" : `API ${t}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="entidade">Entidade</label>
                  <input id="entidade" type="text" placeholder="Ex: PROCESSO, VENDA, CONTRATO"
                    value={entidade} onChange={(e) => setEntidade(e.target.value)} className={inputClass} />
                </div>

                {origemTipo !== "EXCEL" && (
                  <div>
                    <label className={labelClass} htmlFor="apiOrigem">Integração de origem ({origemTipo})</label>
                    <select id="apiOrigem" value={apiOrigemId} onChange={(e) => setApiOrigemId(e.target.value)} className={inputClass}>
                      <option value="">Selecione...</option>
                      {apisOrigem.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      {apisOrigem.length === 0 && apis.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                )}

                {origemTipo === "UAU" && (
                  <>
                    <div>
                      <label className={labelClass} htmlFor="idConsulta">ID da consulta UAU</label>
                      <input id="idConsulta" type="text" placeholder="Ex: 42"
                        value={idConsulta} onChange={(e) => setIdConsulta(e.target.value)} className={inputClass} />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="paramsUau">Parâmetros da consulta (JSON)</label>
                      <textarea id="paramsUau" rows={3} placeholder={'{"empresa": "5", "obra": "EJE04"}'}
                        value={parametrosUau} onChange={(e) => setParametrosUau(e.target.value)}
                        className={inputClass + " resize-none font-mono text-xs"} />
                    </div>
                  </>
                )}

                {origemTipo === "SIENGE" && (
                  <div>
                    <label className={labelClass} htmlFor="billIds">Bill IDs do Sienge (separados por vírgula)</label>
                    <input id="billIds" type="text" placeholder="Ex: 100, 101, 102"
                      value={billIds} onChange={(e) => setBillIds(e.target.value)} className={inputClass} />
                  </div>
                )}

                {origemTipo === "EXCEL" && (
                  <div>
                    <label className={labelClass} htmlFor="excelFile">Arquivo (.xlsx, .xls)</label>
                    <input ref={fileRef} id="excelFile" type="file" accept=".xlsx,.xls"
                      onChange={(e) => setExcelFile(e.target.files?.[0] ?? null)}
                      className="mt-1.5 w-full text-sm text-[#6B7280] file:mr-3 file:rounded-lg file:border file:border-[#E2E4E7] file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium hover:file:bg-[#F0F4F8]" />
                    <p className="mt-1 text-xs text-[#9A9B9E]">Colunas aceitas: Num_arq, Identificador_arq, Empresa_arq, Caminho_arq, etc.</p>
                  </div>
                )}

                {/* destino — selecionado já na etapa 1 para o Excel poder gravar */}
                <div className="pt-2 border-t border-[#E2E4E7]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6B7280] mb-2">Destino (pré-seleção)</p>
                  <div className="flex gap-3">
                    {(["UAU", "SIENGE"] as const).map((t) => (
                      <button key={t} type="button" onClick={() => { setDestinoTipo(t); setApiDestinoId(""); }}
                        className={`rounded-lg border-2 px-5 py-2.5 text-sm font-semibold transition ${destinoTipo === t ? "border-[#1A6EE8] bg-[#1A6EE8]/10 text-[#1A6EE8]" : "border-[#E2E4E7] text-[#6B7280] hover:border-[#1A6EE8]/40"}`}>
                        API {t}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3">
                    <label className={labelClass} htmlFor="apiDestino1">Integração de destino ({destinoTipo})</label>
                    <select id="apiDestino1" value={apiDestinoId} onChange={(e) => setApiDestinoId(e.target.value)} className={inputClass}>
                      <option value="">Selecione...</option>
                      {apisDestino.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      {apisDestino.length === 0 && apis.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                </div>

                {extrError && (
                  <div role="alert" className="rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]">{extrError}</div>
                )}
              </div>

              <div className="mt-6 flex justify-end">
                <button type="button" onClick={() => void executarExtracao()} disabled={extraindo || !isEdit}
                  className="rounded-lg bg-[#1A6EE8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0] disabled:opacity-60">
                  {extraindo ? "Extraindo…" : "Extrair →"}
                </button>
              </div>
            </div>
          )}

          {/* ── Etapa 2: Resultado da extração ──────────────────────────────── */}
          {etapa === 2 && loteAtivo && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#191A1C]">Etapa 2 — Registros extraídos</h2>
                <div className="flex items-center gap-3">
                  <Badge status={loteAtivo.status} mapa={STATUS_LOTE} />
                  <span className="text-sm text-[#6B7280]">{loteAtivo.totalRegistros} registros</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                        <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Chave Origem</th>
                        <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Entidade</th>
                        <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Arquivo</th>
                        <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E4E7]">
                      {registros.length === 0 ? (
                        <tr><td colSpan={4} className="px-6 py-12 text-center text-sm text-[#6B7280]">Sem registros.</td></tr>
                      ) : registros.map((r) => (
                        <tr key={r.id} className="hover:bg-[#F9FAFB]/60">
                          <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">{r.chaveOrigem}</td>
                          <td className="px-5 py-4 text-sm text-[#6B7280]">{r.entidade}</td>
                          <td className="px-5 py-4 text-sm text-[#6B7280]">{r.nomeArquivo ?? "—"}</td>
                          <td className="px-5 py-4"><Badge status={r.status} mapa={STATUS_REG} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between border-t border-[#E2E4E7] bg-[#F9FAFB] px-5 py-3 text-sm text-[#6B7280]">
                  <span>{regTotal} registros · pág. {regPage}/{Math.max(regTotalPages, 1)}</span>
                  <div className="flex gap-2">
                    <button disabled={regPage <= 1} onClick={() => setRegPage(regPage - 1)} className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 hover:bg-[#F0F4F8] disabled:opacity-50">Ant.</button>
                    <button disabled={regPage >= regTotalPages} onClick={() => setRegPage(regPage + 1)} className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 hover:bg-[#F0F4F8] disabled:opacity-50">Próx.</button>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-between">
                <button type="button" onClick={() => setEtapa(1)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">← Voltar</button>
                <button type="button" onClick={() => setEtapa(3)} className="rounded-lg bg-[#1A6EE8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0]">Ir para De-Para →</button>
              </div>
            </div>
          )}

          {/* ── Etapa 3: De-Para ─────────────────────────────────────────────── */}
          {etapa === 3 && loteAtivo && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#191A1C]">Etapa 3 — De-Para ({loteAtivo.origem} → {loteAtivo.destino})</h2>
                {isAdmin && (
                  <button type="button" onClick={() => abrirModalDepara()}
                    className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">
                    + Adicionar mapeamento
                  </button>
                )}
              </div>
              <p className="text-sm text-[#6B7280] mb-4">
                Mapeamentos abaixo são aplicados automaticamente nos registros do lote antes do envio.
                Os que já estão cadastrados para a combinação <strong>{loteAtivo.origem} → {loteAtivo.destino}</strong> aparecem listados.
              </p>

              {deparas.length === 0 ? (
                <div className="rounded-xl border border-[#E2E4E7] bg-[#F9FAFB] px-6 py-10 text-center text-sm text-[#6B7280]">
                  Nenhum de-para cadastrado para esta combinação.<br />
                  {isAdmin && <span className="text-[#1A6EE8] cursor-pointer underline" onClick={() => abrirModalDepara()}>Adicionar agora</span>}
                </div>
              ) : (
                <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden mb-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                          <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Entidade</th>
                          <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Campo</th>
                          <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Valor Origem</th>
                          <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Valor Destino</th>
                          {isAdmin && <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Ações</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E4E7]">
                        {deparas.map((d) => (
                          <tr key={d.id} className="hover:bg-[#F9FAFB]/60">
                            <td className="px-5 py-4 text-sm text-[#6B7280]">{d.entidade}</td>
                            <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">{d.campo}</td>
                            <td className="px-5 py-4 text-sm text-[#6B7280]">{d.valorOrigem}</td>
                            <td className="px-5 py-4 text-sm text-[#6B7280]">{d.valorDestino}</td>
                            {isAdmin && (
                              <td className="px-5 py-4 text-right space-x-3">
                                <button type="button" onClick={() => abrirModalDepara(d)} className="text-sm font-medium text-[#1A6EE8] hover:underline">Editar</button>
                                <button type="button" onClick={() => setDeletandoDepara(d)} className="text-sm font-medium text-[#E53E3E] hover:underline">Excluir</button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {deparaAplicado && (
                <div className="mb-4 rounded-lg bg-green-50 border border-green-200 px-4 py-2.5 text-sm text-green-700 font-medium">
                  ✓ De-Para aplicado aos registros do lote.
                </div>
              )}

              <div className="mt-4 flex justify-between">
                <button type="button" onClick={() => setEtapa(2)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">← Voltar</button>
                <div className="flex gap-3">
                  {!deparaAplicado && deparas.length > 0 && isEdit && (
                    <button type="button" onClick={() => void executarDepara()} disabled={aplicando}
                      className="rounded-lg border border-[#1A6EE8] text-[#1A6EE8] px-4 py-2.5 text-sm font-semibold hover:bg-[#1A6EE8]/5 disabled:opacity-60">
                      {aplicando ? "Aplicando…" : "Aplicar De-Para"}
                    </button>
                  )}
                  <button type="button" onClick={() => setEtapa(4)} className="rounded-lg bg-[#1A6EE8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0]">
                    Configurar Destino →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Etapa 4: Destino ─────────────────────────────────────────────── */}
          {etapa === 4 && loteAtivo && (
            <div className="max-w-xl">
              <h2 className="text-base font-bold text-[#191A1C] mb-4">Etapa 4 — Configurar destino</h2>

              <div className="space-y-4">
                <div>
                  <p className={labelClass + " mb-2"}>Tipo de destino</p>
                  <div className="flex gap-3">
                    {(["UAU", "SIENGE"] as const).map((t) => (
                      <button key={t} type="button" onClick={() => { setDestinoTipo(t); setApiDestinoId(""); }}
                        className={`rounded-lg border-2 px-5 py-2.5 text-sm font-semibold transition ${destinoTipo === t ? "border-[#1A6EE8] bg-[#1A6EE8]/10 text-[#1A6EE8]" : "border-[#E2E4E7] text-[#6B7280] hover:border-[#1A6EE8]/40"}`}>
                        API {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="apiDestino4">Integração de destino ({destinoTipo})</label>
                  <select id="apiDestino4" value={apiDestinoId} onChange={(e) => setApiDestinoId(e.target.value)} className={inputClass}>
                    <option value="">Selecione...</option>
                    {apisDestino.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    {apisDestino.length === 0 && apis.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>

                {/* informativo de campos destino */}
                <div className="rounded-lg bg-[#F9FAFB] border border-[#E2E4E7] p-4 text-sm text-[#6B7280]">
                  {destinoTipo === "UAU" ? (
                    <>
                      <p className="font-semibold text-[#191A1C] mb-1">Campos usados no envio para UAU</p>
                      <ul className="list-disc ml-4 space-y-0.5">
                        <li><code>Identificador_arq</code> — vem da chave de origem ou De-Para</li>
                        <li><code>Empresa_arq</code> — mapeado pelo De-Para (campo empresa)</li>
                        <li><code>Caminho_arq</code> — mapeado pelo De-Para (campo Caminho_arq)</li>
                        <li><code>UsrCad_arq</code> — mapeado pelo De-Para (campo UsrCad_arq)</li>
                      </ul>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-[#191A1C] mb-1">Campos usados no envio para Sienge</p>
                      <ul className="list-disc ml-4 space-y-0.5">
                        <li><code>billId</code> — ID do título de destino (mapeado pelo De-Para ou em tagOrigem)</li>
                        <li><code>fileName</code> — nome do arquivo</li>
                        <li><code>fileContentBase64</code> — conteúdo baixado da origem</li>
                      </ul>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-between">
                <button type="button" onClick={() => setEtapa(3)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">← Voltar</button>
                <button type="button" onClick={() => setEtapa(5)} disabled={!apiDestinoId}
                  className="rounded-lg bg-[#1A6EE8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0] disabled:opacity-60">
                  Revisar e Enviar →
                </button>
              </div>
            </div>
          )}

          {/* ── Etapa 5: Revisão e envio ─────────────────────────────────────── */}
          {etapa === 5 && loteAtivo && (
            <div className="max-w-xl">
              <h2 className="text-base font-bold text-[#191A1C] mb-4">Etapa 5 — Revisão e envio</h2>

              <div className="rounded-xl border border-[#E2E4E7] bg-[#F9FAFB] p-5 space-y-2 text-sm mb-6">
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Lote</span>
                  <span className="font-medium text-[#191A1C]">{loteAtivo.id.slice(0, 8)}…</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Origem</span>
                  <span className="font-medium text-[#191A1C]">{loteAtivo.origem}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Destino</span>
                  <span className="font-medium text-[#191A1C]">{loteAtivo.destino} ({destinoTipo})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Registros</span>
                  <span className="font-medium text-[#191A1C]">{loteAtivo.totalRegistros}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">De-Para aplicado</span>
                  <span className={`font-medium ${deparaAplicado ? "text-[#02D95F]" : "text-[#D97706]"}`}>{deparaAplicado ? "Sim" : "Não (pular)"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Status atual</span>
                  <Badge status={loteAtivo.status} mapa={STATUS_LOTE} />
                </div>
              </div>

              {envioResultado && (
                <div className={`mb-4 rounded-lg border px-4 py-3 text-sm font-medium ${envioResultado.erros === 0 ? "border-green-200 bg-green-50 text-green-700" : "border-orange-200 bg-orange-50 text-orange-700"}`}>
                  {envioResultado.message}
                </div>
              )}

              {logs.length > 0 && (
                <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden mb-4 max-h-64 overflow-y-auto">
                  <ul className="divide-y divide-[#E2E4E7]">
                    {logs.map((l) => (
                      <li key={l.id} className="flex items-start gap-3 px-4 py-3">
                        <span className={`mt-0.5 px-2 py-0.5 rounded text-xs font-bold shrink-0 ${NIVEL_LOG[l.nivel] ?? "bg-gray-100 text-gray-700"}`}>{l.nivel}</span>
                        <div className="min-w-0">
                          <p className="text-sm text-[#191A1C]">{l.mensagem}</p>
                          <p className="text-xs text-[#9A9B9E]">{fmtDH(l.createdAt)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-between">
                <button type="button" onClick={() => setEtapa(4)} disabled={enviando} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8] disabled:opacity-60">← Voltar</button>
                <div className="flex gap-3">
                  {envioResultado && (
                    <button type="button" onClick={resetarWizard} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Nova migração</button>
                  )}
                  {!envioResultado && isEdit && (
                    <button type="button" onClick={() => void executarEnvio()} disabled={enviando}
                      className="rounded-lg bg-[#1A6EE8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0] disabled:opacity-60">
                      {enviando ? "Enviando…" : "Confirmar envio"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══ ABA HISTÓRICO ══════════════════════════════════════════════════ */}
      {aba === "historico" && (
        <>
          {loteError && (
            <div role="alert" className="mb-4 flex items-center justify-between rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]">
              {loteError}
              <button type="button" onClick={() => void carregarLotes()} className="underline ml-3">Tentar novamente</button>
            </div>
          )}
          <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Criado</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Origem → Destino</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Status</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Reg / Proc / Erros</th>
                    <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E7]">
                  {loteLoading ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-[#6B7280]">Carregando...</td></tr>
                  ) : lotes.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-[#6B7280]">Nenhum lote encontrado.</td></tr>
                  ) : lotes.map((l) => (
                    <tr key={l.id} className="hover:bg-[#F9FAFB]/60">
                      <td className="px-5 py-4 text-sm text-[#6B7280]">{fmtDH(l.createdAt)}</td>
                      <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">{l.origem} → {l.destino}</td>
                      <td className="px-5 py-4"><Badge status={l.status} mapa={STATUS_LOTE} /></td>
                      <td className="px-5 py-4 text-sm text-[#6B7280]">{l.totalRegistros} / {l.processados} / {l.erros}</td>
                      <td className="px-5 py-4 text-right space-x-3">
                        <button type="button" onClick={() => void abrirDetalhe(l)} className="text-sm font-medium text-[#1A6EE8] hover:underline">Ver</button>
                        {isAdmin && <button type="button" onClick={() => setDeletandoLote(l)} className="text-sm font-medium text-[#E53E3E] hover:underline">Excluir</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-[#E2E4E7] bg-[#F9FAFB] px-5 py-3 text-sm text-[#6B7280]">
              <span>{loteTotal} lotes · pág. {lotePage}/{Math.max(loteTotalPages, 1)}</span>
              <div className="flex gap-2">
                <button disabled={lotePage <= 1} onClick={() => setLotePage(lotePage - 1)} className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 hover:bg-[#F0F4F8] disabled:opacity-50">Ant.</button>
                <button disabled={lotePage >= loteTotalPages} onClick={() => setLotePage(lotePage + 1)} className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 hover:bg-[#F0F4F8] disabled:opacity-50">Próx.</button>
              </div>
            </div>
          </div>

          {/* detalhe lote */}
          {loteDetalhe && (
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#191A1C]">Lote {loteDetalhe.lote.id.slice(0, 8)}… — {loteDetalhe.lote.origem} → {loteDetalhe.lote.destino}</h2>
                <button type="button" onClick={() => setLoteDetalhe(null)} className="text-sm text-[#6B7280] hover:text-[#191A1C]">Fechar</button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* registros */}
                <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
                  <div className="border-b border-[#E2E4E7] bg-[#F9FAFB] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Registros</div>
                  <div className="overflow-x-auto max-h-72">
                    <table className="w-full text-left border-collapse">
                      <thead><tr className="border-b border-[#E2E4E7]">
                        <th className="px-4 py-2.5 text-xs font-semibold text-[#6B7280]">Chave</th>
                        <th className="px-4 py-2.5 text-xs font-semibold text-[#6B7280]">Status</th>
                      </tr></thead>
                      <tbody className="divide-y divide-[#E2E4E7]">
                        {loteDetalhe.regs.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F9FAFB]/60">
                            <td className="px-4 py-3 text-sm text-[#191A1C]">{r.chaveOrigem}</td>
                            <td className="px-4 py-3"><Badge status={r.status} mapa={STATUS_REG} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                {/* logs */}
                <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
                  <div className="border-b border-[#E2E4E7] bg-[#F9FAFB] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Logs</div>
                  <ul className="divide-y divide-[#E2E4E7] max-h-72 overflow-y-auto">
                    {loteDetalhe.logs.length === 0 ? (
                      <li className="px-4 py-6 text-center text-sm text-[#6B7280]">Sem logs.</li>
                    ) : loteDetalhe.logs.map((l) => (
                      <li key={l.id} className="flex items-start gap-3 px-4 py-3">
                        <span className={`mt-0.5 px-2 py-0.5 rounded text-xs font-bold shrink-0 ${NIVEL_LOG[l.nivel] ?? "bg-gray-100 text-gray-700"}`}>{l.nivel}</span>
                        <div>
                          <p className="text-sm text-[#191A1C]">{l.mensagem}</p>
                          <p className="text-xs text-[#9A9B9E]">{fmtDH(l.createdAt)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ═══ ABA DEPARA ═══════════════════════════════════════════════════ */}
      {aba === "depara" && (
        <>
          {deparaGlobalError && (
            <div role="alert" className="mb-4 flex items-center justify-between rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]">
              {deparaGlobalError}
              <button type="button" onClick={() => void carregarTodasDeparas()} className="underline ml-3">Tentar novamente</button>
            </div>
          )}
          <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Entidade</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Origem → Destino</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Campo</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Valor Origem</th>
                    <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Valor Destino</th>
                    {isAdmin && <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E4E7]">
                  {deparaLoading ? (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-[#6B7280]">Carregando...</td></tr>
                  ) : todasDeparas.length === 0 ? (
                    <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-[#6B7280]">Nenhum depara cadastrado.</td></tr>
                  ) : todasDeparas.map((d) => (
                    <tr key={d.id} className="hover:bg-[#F9FAFB]/60">
                      <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">{d.entidade}</td>
                      <td className="px-5 py-4 text-sm text-[#6B7280]">{d.origem} → {d.destino}</td>
                      <td className="px-5 py-4 text-sm text-[#6B7280]">{d.campo}</td>
                      <td className="px-5 py-4 text-sm text-[#6B7280]">{d.valorOrigem}</td>
                      <td className="px-5 py-4 text-sm text-[#6B7280]">{d.valorDestino}</td>
                      {isAdmin && (
                        <td className="px-5 py-4 text-right space-x-3">
                          <button type="button" onClick={() => abrirModalDeparaGlobal(d)} className="text-sm font-medium text-[#1A6EE8] hover:underline">Editar</button>
                          <button type="button" onClick={() => setDeletandoDeparaGlobal(d)} className="text-sm font-medium text-[#E53E3E] hover:underline">Excluir</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ══ MODAL: Depara inline (wizard etapa 3) ═══════════════════════════ */}
      <ModalBase open={modalDepara} onClose={() => setModalDepara(false)} title={editingDepara ? "Editar De-Para" : "Novo De-Para"}>
        <DeparaFormFields form={deparaForm} setForm={setDeparaForm} campos={deparaForm_campos} />
        {deparaFormError && <div role="alert" className="mt-3 rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]">{deparaFormError}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setModalDepara(false)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
          <button type="button" onClick={() => void salvarDepara()} disabled={deparaSaving} className="rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0] disabled:opacity-60">
            {deparaSaving ? "Salvando…" : editingDepara ? "Salvar" : "Criar"}
          </button>
        </div>
      </ModalBase>

      {/* ══ MODAL: Excluir depara inline ═════════════════════════════════════ */}
      <ModalBase open={!!deletandoDepara} onClose={() => setDeletandoDepara(null)} title="Excluir De-Para">
        <p className="text-sm text-[#6B7280]">Excluir mapeamento do campo <strong className="text-[#191A1C]">{deletandoDepara?.campo}</strong>?</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setDeletandoDepara(null)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
          <button type="button" onClick={() => deletandoDepara && void excluirDepara(deletandoDepara.id)} className="rounded-lg bg-[#E53E3E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C53030]">Excluir</button>
        </div>
      </ModalBase>

      {/* ══ MODAL: Depara global ══════════════════════════════════════════════ */}
      <ModalBase open={modalDeparaGlobal} onClose={() => setModalDeparaGlobal(false)} title={editingDeparaGlobal ? "Editar De-Para" : "Novo De-Para"}>
        <DeparaFormFields form={deparaGlobalForm} setForm={setDeparaGlobalForm} campos={deparaForm_campos} />
        {deparaGlobalFormError && <div role="alert" className="mt-3 rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]">{deparaGlobalFormError}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setModalDeparaGlobal(false)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
          <button type="button" onClick={() => void salvarDeparaGlobal()} disabled={deparaGlobalSaving} className="rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0] disabled:opacity-60">
            {deparaGlobalSaving ? "Salvando…" : editingDeparaGlobal ? "Salvar" : "Criar"}
          </button>
        </div>
      </ModalBase>

      {/* ══ MODAL: Excluir depara global ════════════════════════════════════ */}
      <ModalBase open={!!deletandoDeparaGlobal} onClose={() => setDeletandoDeparaGlobal(null)} title="Excluir De-Para">
        <p className="text-sm text-[#6B7280]">Excluir mapeamento do campo <strong className="text-[#191A1C]">{deletandoDeparaGlobal?.campo}</strong>?</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setDeletandoDeparaGlobal(null)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
          <button type="button" onClick={() => deletandoDeparaGlobal && void excluirDeparaGlobal(deletandoDeparaGlobal.id)} className="rounded-lg bg-[#E53E3E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C53030]">Excluir</button>
        </div>
      </ModalBase>

      {/* ══ MODAL: Excluir lote ══════════════════════════════════════════════ */}
      <ModalBase open={!!deletandoLote} onClose={() => setDeletandoLote(null)} title="Excluir Lote">
        <p className="text-sm text-[#6B7280]">Excluir lote <strong className="text-[#191A1C]">{deletandoLote?.origem} → {deletandoLote?.destino}</strong>?</p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => setDeletandoLote(null)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
          <button type="button" onClick={() => deletandoLote && void deletarLote(deletandoLote.id)} className="rounded-lg bg-[#E53E3E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C53030]">Excluir</button>
        </div>
      </ModalBase>
    </section>
  );
}

// ─── Formulário de depara reutilizável ───────────────────────────────────────

function DeparaFormFields({
  form, setForm, campos,
}: {
  form: CreateDeparaPayload;
  setForm: (f: CreateDeparaPayload) => void;
  campos: string[];
}) {
  const inputClass =
    "mt-1.5 w-full rounded-lg border border-[#E2E4E7] bg-white px-3.5 py-2.5 text-sm text-[#191A1C] placeholder:text-[#9A9B9E] transition focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20";
  const labelClass = "block text-xs font-semibold uppercase tracking-wider text-[#6B7280]";
  return (
    <div className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="df-entidade">Entidade</label>
        <input id="df-entidade" type="text" placeholder="Ex: PROCESSO" value={form.entidade}
          onChange={(e) => setForm({ ...form, entidade: e.target.value })} className={inputClass} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="df-origem">Origem</label>
          <select id="df-origem" value={form.origem} onChange={(e) => setForm({ ...form, origem: e.target.value })} className={inputClass}>
            {["UAU", "SIENGE", "EXCEL"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="df-destino">Destino</label>
          <select id="df-destino" value={form.destino} onChange={(e) => setForm({ ...form, destino: e.target.value })} className={inputClass}>
            {["UAU", "SIENGE"].map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="df-campo">Campo</label>
        <input id="df-campo" type="text" placeholder="Ex: Empresa_arq, UsrCad_arq, billId"
          value={form.campo} onChange={(e) => setForm({ ...form, campo: e.target.value })}
          className={inputClass} list="df-campo-list" />
        <datalist id="df-campo-list">
          {campos.map((c) => <option key={c} value={c} />)}
        </datalist>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="df-vorigem">Valor Origem</label>
          <input id="df-vorigem" type="text" placeholder="Ex: 5" value={form.valorOrigem}
            onChange={(e) => setForm({ ...form, valorOrigem: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="df-vdestino">Valor Destino</label>
          <input id="df-vdestino" type="text" placeholder="Ex: 12" value={form.valorDestino}
            onChange={(e) => setForm({ ...form, valorDestino: e.target.value })} className={inputClass} />
        </div>
      </div>
    </div>
  );
}
