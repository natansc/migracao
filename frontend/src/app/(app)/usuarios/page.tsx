"use client";

/* eslint-disable react-hooks/set-state-in-effect */
import React, { useCallback, useEffect, useState } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

type User = {
  id: number;
  username: string;
  email?: string | null;
  role: string;
  createdAt: string;
  updatedAt: string;
};

type FormState = {
  username: string;
  email?: string | null;
  role: string;
  password?: string;
};

const emptyForm: FormState = {
  username: "",
  email: undefined,
  role: "VISUALIZACAO",
  password: "",
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-[#E2E4E7] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#191A1C] placeholder:text-[#9A9B9E] transition focus:border-[#1A6EE8] focus:outline-none focus:ring-2 focus:ring-[#1A6EE8]/20";

const fields: { key: keyof FormState; label: string; placeholder: string; type: string }[] = [
  { key: "username", label: "Usuário", placeholder: "Digite o nome de usuário", type: "text" },
  { key: "email", label: "E-mail", placeholder: "exemplo@email.com", type: "email" },
  { key: "role", label: "Função", placeholder: "VISUALIZACAO ou ADMIN", type: "text" },
  { key: "password", label: "Senha", placeholder: "Digite a senha", type: "password" },
];

function authHeaders(): Record<string, string> {
  const token = window.localStorage.getItem("tm_access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function useUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Novos estados para UX (Toast e Modal de Exclusão)
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    setIsAdmin(window.localStorage.getItem("tm_role") === "ADMIN");
  }, []);

  // Função para exibir mensagem bonitinha
  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500); // Some após 3.5 segundos
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/users`, { headers: authHeaders() });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as User[];
      setUsers(data);
      setError(null);
    } catch {
      setError("Não foi possível carregar os usuários.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFieldChange = (key: keyof FormState, value: string) => {
    setForm((prev) => ({
      ...prev,
      [key]: key === "email" && value === "" ? undefined : value,
    }));
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ username: "", email: undefined, role: "VISUALIZACAO", password: "" });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (user: User) => {
    setEditingId(user.id);
    setForm({ username: user.username, email: user.email ?? undefined, role: user.role, password: "" });
    setFormError(null);
    setModalOpen(true);
  };

  const save = useCallback(async () => {
    if (!isAdmin) {
      setFormError("Apenas administradores podem salvar usuários.");
      return;
    }

    setFormError(null);
    setSaving(true);

    try {
      const body = JSON.stringify({
        username: form.username,
        email: form.email,
        role: form.role,
        ...(form.password ? { password: form.password } : {}),
      });

      const response = editingId
        ? await fetch(`${API_BASE_URL}/users/${editingId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body,
          })
        : await fetch(`${API_BASE_URL}/users`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body,
          });

      if (!response.ok) throw new Error();

      setModalOpen(false);
      showToast(editingId ? "Usuário atualizado com sucesso!" : "Usuário criado com sucesso!", "success");
      void load();
    } catch {
      setFormError("Não foi possível salvar o usuário. Verifique os dados.");
    } finally {
      setSaving(false);
    }
  }, [editingId, form, isAdmin, load, showToast]);

  const confirmDelete = (id: number) => {
    if (!isAdmin) {
      setFormError("Apenas administradores podem excluir usuários.");
      return;
    }
    setDeleteId(id); // Abre o modal de exclusão
  };

  const executeDelete = useCallback(async () => {
    if (!deleteId) return;

    try {
      const response = await fetch(`${API_BASE_URL}/users/${deleteId}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!response.ok) throw new Error();
      
      setDeleteId(null); // Fecha o modal
      showToast("Usuário excluído com sucesso!", "success");
      void load();
    } catch {
      setDeleteId(null);
      showToast("Erro ao excluir o usuário.", "error");
    }
  }, [deleteId, load, showToast]);

  return {
    users, loading, error, modalOpen, setModalOpen, editingId, form, saving, formError,
    isAdmin, openCreate, openEdit, save, confirmDelete, handleFieldChange, fields,
    toast, deleteId, setDeleteId, executeDelete
  };
}

export default function UsuariosPage() {
  const {
    users, loading, error, modalOpen, setModalOpen, editingId, form, saving, formError,
    isAdmin, openCreate, openEdit, save, confirmDelete, handleFieldChange, fields,
    toast, deleteId, setDeleteId, executeDelete
  } = useUsers();

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center text-sm font-medium text-[#6B7280]">
        Carregando...
      </div>
    );
  }

  if (error) {
    return (
      <div className="m-6 rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 p-4 text-sm text-[#E53E3E]">
        {error}
      </div>
    );
  }

  return (
    <section className="p-6 max-w-7xl mx-auto">
      {/* COMPONENTE DE TOAST (Mensagem flutuante) */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-[100] flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg transition-all animate-in slide-in-from-top-2 ${
            toast.type === "success" ? "bg-green-600" : "bg-red-600"
          }`}
        >
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      )}

      {/* Header da Página */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#191A1C] tracking-tight">Usuários</h1>
          <p className="text-sm text-[#6B7280] mt-0.5">Gerencie os acessos, permissões e contas de usuários do sistema.</p>
        </div>

        {isAdmin && (
          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1656C0]"
          >
            + Novo Usuário
          </button>
        )}
      </div>

      {/* Cartão contendo a Tabela */}
      <div className="rounded-xl border border-[#E2E4E7] bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E4E7] bg-[#F9FAFB]">
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Usuário</th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">E-mail</th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Função</th>
                <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Criado em</th>
                <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E4E7]">
              {users.map((user) => (
                <tr key={user.id} className="transition hover:bg-[#F9FAFB]/60">
                  <td className="px-5 py-4 text-sm font-medium text-[#191A1C]">{user.username}</td>
                  <td className="px-5 py-4 text-sm text-[#6B7280]">{user.email || "-"}</td>
                  <td className="px-5 py-4 text-sm text-[#6B7280]">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      user.role === "ADMIN" ? "bg-blue-50 text-[#1A6EE8]" : "bg-gray-100 text-gray-700"
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-[#6B7280]">{user.createdAt}</td>
                  <td className="px-5 py-4 text-right space-x-3">
                    {isAdmin && (
                      <>
                        <button onClick={() => openEdit(user)} className="text-sm font-medium text-[#1A6EE8] hover:underline">Editar</button>
                        <button onClick={() => confirmDelete(user.id)} className="text-sm font-medium text-[#E53E3E] hover:underline">Excluir</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-[#6B7280]">Nenhum usuário encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL DE CRIAR/EDITAR USUÁRIO */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#191A1C]/50 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <div className="relative z-50 w-full max-w-md rounded-xl bg-white shadow-2xl overflow-hidden border border-[#E2E4E7] animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-[#E2E4E7] px-6 py-4 bg-[#F9FAFB]">
              <h2 className="text-base font-bold text-[#191A1C]">{editingId ? "Editar Usuário" : "Novo Usuário"}</h2>
              <button onClick={() => setModalOpen(false)} className="rounded-md p-1.5 text-[#9A9B9E] hover:bg-[#E2E4E7]/50">✕</button>
            </div>
            
            <div className="space-y-4 px-6 py-5">
              {fields.map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B7280]">{field.label}</label>
                  <input
                    type={field.type}
                    value={(form[field.key] as string) ?? ""}
                    onChange={(e) => handleFieldChange(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    className={inputClass}
                  />
                </div>
              ))}
              {formError && <div className="rounded-lg border border-[#E53E3E]/30 bg-[#E53E3E]/10 px-3.5 py-2.5 text-sm text-[#E53E3E]">{formError}</div>}
            </div>

            <div className="border-t border-[#E2E4E7] px-6 py-4 bg-[#F9FAFB] flex items-center justify-end gap-3">
              <button onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
              <button disabled={saving} onClick={save} className="rounded-lg bg-[#1A6EE8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1656C0] disabled:opacity-60">
                {saving ? "Salvando..." : editingId ? "Atualizar" : "Cadastrar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#191A1C]/50 backdrop-blur-xs" onClick={() => setDeleteId(null)} />
          <div className="relative z-50 w-full max-w-sm rounded-xl bg-white shadow-2xl overflow-hidden border border-[#E2E4E7] animate-in fade-in zoom-in-95">
            <div className="px-6 py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mb-4">
                <span className="text-2xl">⚠️</span>
              </div>
              <h2 className="text-lg font-bold text-[#191A1C]">Excluir Usuário</h2>
              <p className="text-sm text-[#6B7280] mt-2">Tem certeza que deseja excluir este usuário? Essa ação não poderá ser desfeita.</p>
            </div>
            <div className="border-t border-[#E2E4E7] px-6 py-4 bg-[#F9FAFB] flex items-center justify-center gap-3">
              <button onClick={() => setDeleteId(null)} className="w-full rounded-lg border border-[#E2E4E7] bg-white px-4 py-2.5 text-sm font-medium hover:bg-[#F0F4F8]">Cancelar</button>
              <button onClick={executeDelete} className="w-full rounded-lg bg-[#E53E3E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#C53030]">Sim, Excluir</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}