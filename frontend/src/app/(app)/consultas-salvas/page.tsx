"use client";

import React, {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import type { ApiIntegration } from "@/types/api-integration";
import type { ConsultaSalva, CreateConsultaSalvaPayload } from "@/types/consulta-salva";
import { consultasSalvasApi } from "@/lib/api/consultas-salvas";
import { apiIntegrationsApi } from "@/lib/api/api-integrations";

// ─── helpers ─────────────────────────────────────────────────────────────────

const inputClass =
  "mt-1.5 w-full rounded-lg border border-[#E2E4E7] bg-white px-3.5 py-2.5 text-sm text-[#191A1C] placeholder:text-[#9A9B9E] transition focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20";
const labelClass =
  "block text-xs font-semibold uppercase tracking-wider text-[#6B7280]";

function Toast({
  message,
  type,
}: {
  message: string;
  type: "success" | "error";
}) {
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
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-[#E2E4E7] px-6 py-4">
          <h2 className="text-base font-bold text-[#191A1C]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F0F4F8]"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18 18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// ─── form ─────────────────────────────────────────────────────────────────────

type FormData = {
  nome: string;
  apiIntegrationId: string;
  entidade: string;
  idConsulta: string;
  parametros: string;
  descricao: string;
};

const emptyForm = (): FormData => ({
  nome: "",
  apiIntegrationId: "",
  entidade: "",
  idConsulta: "",
  parametros: "",
  descricao: "",
});

function toPayload(form: FormData): CreateConsultaSalvaPayload {
  const payload: CreateConsultaSalvaPayload = {
    nome: form.nome,
    apiIntegrationId: Number(form.apiIntegrationId),
    entidade: form.entidade,
  };
  if (form.idConsulta.trim()) payload.idConsulta = form.idConsulta.trim();
  if (form.parametros.trim()) {
    payload.parametros = JSON.parse(form.parametros) as Record<string, unknown>;
  }
  if (form.descricao.trim()) payload.descricao = form.descricao.trim();
  return payload;
}

// ─── page ─────────────────────────────────────────────────────────────────────

export default function ConsultasSalvasPage() {
  const isAdmin = useSyncExternalStore(
    () => () => {},
    () => window.localStorage.getItem("tm_role") === "ADMIN",
    () => false
  );
  const isEdit = useSyncExternalStore(
    () => () => {},
    () =>
      ["ADMIN", "EDIT"].includes(
        window.localStorage.getItem("tm_role") ?? ""
      ),
    () => false
  );

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const showToast = useCallback(
    (message: string, type: "success" | "error") => {
      setToast({ message, type });
      setTimeout(() => setToast(null), 3500);
    },
    []
  );

  // lista
  const [data, setData] = useState<ConsultaSalva[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [filterApi, setFilterApi] = useState("");

  // apis disponíveis
  const [apis, setApis] = useState<ApiIntegration[]>([]);
  useEffect(() => {
    apiIntegrationsApi
      .list({ limit: 100 })
      .then((r) => setApis(r.data))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await consultasSalvasApi.list({
        page,
        limit: 10,
        search: search || undefined,
        apiIntegrationId: filterApi ? Number(filterApi) : undefined,
      });
      setData(r.data);
      setTotal(r.total);
      setTotalPages(r.totalPages);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar.");
    } finally {
      setLoading(false);
    }
  }, [page, search, filterApi]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 300);
    return () => clearTimeout(t);
  }, [load]);

  // debounce busca
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ConsultaSalva | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function openModal(item?: ConsultaSalva) {
    if (item) {
      setEditing(item);
      setForm({
        nome: item.nome,
        apiIntegrationId: String(item.apiIntegrationId),
        entidade: item.entidade,
        idConsulta: item.idConsulta ?? "",
        parametros: item.parametros
          ? JSON.stringify(item.parametros, null, 2)
          : "",
        descricao: item.descricao ?? "",
      });
    } else {
      setEditing(null);
      setForm(emptyForm());
    }
    setFormError(null);
    setModalOpen(true);
  }

  async function save() {
    if (!form.nome.trim()) {
      setFormError("Nome é obrigatório.");
      return;
    }
    if (!form.apiIntegrationId) {
      setFormError("Selecione uma integração.");
      return;
    }
    if (!form.entidade.trim()) {
      setFormError("Entidade é obrigatória.");
      return;
    }
    if (form.parametros.trim()) {
      try {
        JSON.parse(form.parametros);
      } catch {
        setFormError("Parâmetros devem ser JSON válido.");
        return;
      }
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = toPayload(form);
      if (editing) {
        await consultasSalvasApi.update(editing.id, payload);
        showToast("Consulta atualizada.", "success");
      } else {
        await consultasSalvasApi.create(payload);
        showToast("Consulta salva criada.", "success");
      }
      setModalOpen(false);
      void load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  // excluir
  const [deleting, setDeleting] = useState<ConsultaSalva | null>(null);
  async function remove() {
    if (!deleting) return;
    try {
      await consultasSalvasApi.remove(deleting.id);
      setDeleting(null);
      showToast("Consulta excluída.", "success");
      void load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro.", "error");
    }
  }

  // ─── render ─────────────────────────────────────────────────────────────

  return (
    <section className="p-6 max-w-7xl mx-auto">
      {toast && <Toast message={toast.message} type={toast.type} />}

      {/* cabeçalho */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#191A1C] tracking-tight">
            Consultas Salvas
          </h1>
          <p className="text-sm text-[#6B7280] mt-0.5">
            Salve parâmetros de consulta para reutilizar em qualquer tela de
            extração.
          </p>
        </div>
        {isEdit && (
          <button
            type="button"
            onClick={() => openModal()}
            className="inline-flex items-center rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0]"
          >
            + Nova Consulta
          </button>
        )}
      </div>

      {/* filtros */}
      <div className="mb-4 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Buscar por nome ou entidade..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="rounded-lg border border-[#E2E4E7] bg-white px-3.5 py-2.5 text-sm text-[#191A1C] placeholder:text-[#9A9B9E] focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20 sm:w-72"
        />
        <select
          value={filterApi}
          onChange={(e) => {
            setFilterApi(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[#E2E4E7] bg-white px-3.5 py-2.5 text-sm text-[#191A1C] focus:border-[#1A6EE8] focus:outline-none sm:w-64"
        >
          <option value="">Todas as integrações</option>
          {apis.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* erro */}
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]"
        >
          {error}
          <button
            type="button"
            onClick={() => void load()}
            className="underline ml-3"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* tabela */}
      <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Nome
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Integração
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Entidade
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  ID Consulta
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Parâmetros
                </th>
                {isEdit && (
                  <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Ações
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E4E7]">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-[#6B7280]"
                  >
                    Carregando...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-sm text-[#6B7280]"
                  >
                    Nenhuma consulta salva encontrada.
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F9FAFB]/60">
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-[#191A1C]">
                        {item.nome}
                      </p>
                      {item.descricao && (
                        <p className="text-xs text-[#9A9B9E] mt-0.5">
                          {item.descricao}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm text-[#6B7280]">
                      {item.apiIntegration.name}
                      {item.apiIntegration.tipoErp && (
                        <span className="ml-1.5 rounded bg-[#F0F4F8] px-1.5 py-0.5 text-xs font-medium text-[#6B7280]">
                          {item.apiIntegration.tipoErp}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm text-[#6B7280]">
                      {item.entidade}
                    </td>
                    <td className="px-5 py-4 text-sm text-[#6B7280] font-mono">
                      {item.idConsulta ?? "—"}
                    </td>
                    <td className="px-5 py-4 text-sm text-[#6B7280]">
                      {item.parametros ? (
                        <code className="rounded bg-[#F0F4F8] px-2 py-1 text-xs font-mono break-all">
                          {JSON.stringify(item.parametros)}
                        </code>
                      ) : (
                        "—"
                      )}
                    </td>
                    {isEdit && (
                      <td className="px-5 py-4 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => openModal(item)}
                          className="text-sm font-medium text-[#1A6EE8] hover:underline"
                        >
                          Editar
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleting(item)}
                            className="text-sm font-medium text-[#E53E3E] hover:underline"
                          >
                            Excluir
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[#E2E4E7] bg-[#F9FAFB] px-5 py-3 text-sm text-[#6B7280]">
          <span>
            {total} consultas · pág. {page}/{Math.max(totalPages, 1)}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 hover:bg-[#F0F4F8] disabled:opacity-50"
            >
              Ant.
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="rounded-lg border border-[#E2E4E7] bg-white px-3 py-1.5 hover:bg-[#F0F4F8] disabled:opacity-50"
            >
              Próx.
            </button>
          </div>
        </div>
      </div>

      {/* ── modal criar/editar ─────────────────────────────────────────── */}
      <ModalBase
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar Consulta Salva" : "Nova Consulta Salva"}
      >
        <div className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="cs-nome">
              Nome *
            </label>
            <input
              id="cs-nome"
              type="text"
              placeholder="Ex: Processos EJE04 - 2024"
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-api">
              Integração de API *
            </label>
            <select
              id="cs-api"
              value={form.apiIntegrationId}
              onChange={(e) =>
                setForm({ ...form, apiIntegrationId: e.target.value })
              }
              className={inputClass}
            >
              <option value="">Selecione...</option>
              {apis.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                  {(a as ApiIntegration & { tipoErp?: string }).tipoErp
                    ? ` (${(a as ApiIntegration & { tipoErp?: string }).tipoErp})`
                    : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-entidade">
              Entidade *
            </label>
            <input
              id="cs-entidade"
              type="text"
              placeholder="Ex: PROCESSO, VENDA, CONTRATO"
              value={form.entidade}
              onChange={(e) => setForm({ ...form, entidade: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-idConsulta">
              ID da consulta (UAU)
            </label>
            <input
              id="cs-idConsulta"
              type="text"
              placeholder="Ex: 42"
              value={form.idConsulta}
              onChange={(e) =>
                setForm({ ...form, idConsulta: e.target.value })
              }
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-params">
              Parâmetros (JSON)
            </label>
            <textarea
              id="cs-params"
              rows={4}
              placeholder={'{"empresa": "5", "obra": "EJE04"}'}
              value={form.parametros}
              onChange={(e) =>
                setForm({ ...form, parametros: e.target.value })
              }
              className={inputClass + " resize-none font-mono text-xs"}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="cs-descricao">
              Descrição
            </label>
            <input
              id="cs-descricao"
              type="text"
              placeholder="Descrição opcional"
              value={form.descricao}
              onChange={(e) =>
                setForm({ ...form, descricao: e.target.value })
              }
              className={inputClass}
            />
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]"
            >
              {formError}
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving}
            className="rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1656C0] disabled:opacity-60"
          >
            {saving ? "Salvando…" : editing ? "Salvar" : "Criar"}
          </button>
        </div>
      </ModalBase>

      {/* ── modal excluir ─────────────────────────────────────────────── */}
      <ModalBase
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Excluir Consulta Salva"
      >
        <p className="text-sm text-[#6B7280]">
          Excluir a consulta{" "}
          <strong className="text-[#191A1C]">{deleting?.nome}</strong>? Esta
          ação não pode ser desfeita.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setDeleting(null)}
            className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void remove()}
            className="rounded-lg bg-[#E53E3E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C53030]"
          >
            Excluir
          </button>
        </div>
      </ModalBase>
    </section>
  );
}
