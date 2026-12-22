import type {
  VinculoAnexoLote,
  VinculoAnexo,
  VinculoAnexoDepara,
  VinculoAnexoLog,
  CreateLotePayload,
  ExtrairAnexosPayload,
  CreateDeparaPayload,
} from '@/types/vinculo-anexo';
import { fetchClient } from './api-integrations';

type PaginatedResult<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export const vinculoAnexoApi = {
  // lotes
  listarLotes: (params: { page?: number; limit?: number; status?: string; origem?: string; destino?: string }) => {
    const q = new URLSearchParams();
    if (params.page) q.append('page', String(params.page));
    if (params.limit) q.append('limit', String(params.limit));
    if (params.status) q.append('status', params.status);
    if (params.origem) q.append('origem', params.origem);
    if (params.destino) q.append('destino', params.destino);
    return fetchClient<PaginatedResult<VinculoAnexoLote>>(`/vinculo-anexo/lotes?${q.toString()}`);
  },

  criarLote: (data: CreateLotePayload) =>
    fetchClient<VinculoAnexoLote>('/vinculo-anexo/lotes', { method: 'POST', body: JSON.stringify(data) }),

  buscarLote: (id: string) =>
    fetchClient<VinculoAnexoLote>(`/vinculo-anexo/lotes/${id}`),

  deletarLote: (id: string) =>
    fetchClient<{ message: string }>(`/vinculo-anexo/lotes/${id}`, { method: 'DELETE' }),

  listarRegistros: (loteId: string, params: { page?: number; limit?: number; status?: string }) => {
    const q = new URLSearchParams();
    if (params.page) q.append('page', String(params.page));
    if (params.limit) q.append('limit', String(params.limit));
    if (params.status) q.append('status', params.status);
    return fetchClient<PaginatedResult<VinculoAnexo>>(`/vinculo-anexo/lotes/${loteId}/registros?${q.toString()}`);
  },

  listarLogs: (loteId: string) =>
    fetchClient<VinculoAnexoLog[]>(`/vinculo-anexo/lotes/${loteId}/logs`),

  aplicarDepara: (loteId: string) =>
    fetchClient<{ message: string; aplicados: number }>(`/vinculo-anexo/lotes/${loteId}/aplicar-depara`, {
      method: 'POST',
    }),

  enviarLote: (loteId: string, data: { apiIntegrationOrigemId: number; apiIntegrationDestinoId: number }) =>
    fetchClient<{ message: string; enviados: number; erros: number; status: string }>(
      `/vinculo-anexo/lotes/${loteId}/enviar`,
      { method: 'POST', body: JSON.stringify(data) },
    ),

  // extração
  extrair: (data: ExtrairAnexosPayload) =>
    fetchClient<{ message: string; lote: VinculoAnexoLote }>('/vinculo-anexo/extrair', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  importarExcel: (formData: FormData) =>
    fetchClient<{ message: string; loteId: string }>('/vinculo-anexo/importar-excel', {
      method: 'POST',
      body: formData,
    }),

  // depara
  listarDepara: (params: { entidade?: string; origem?: string; destino?: string; campo?: string }) => {
    const q = new URLSearchParams();
    if (params.entidade) q.append('entidade', params.entidade);
    if (params.origem) q.append('origem', params.origem);
    if (params.destino) q.append('destino', params.destino);
    if (params.campo) q.append('campo', params.campo);
    return fetchClient<VinculoAnexoDepara[]>(`/vinculo-anexo/depara?${q.toString()}`);
  },

  criarDepara: (data: CreateDeparaPayload) =>
    fetchClient<VinculoAnexoDepara>('/vinculo-anexo/depara', { method: 'POST', body: JSON.stringify(data) }),

  atualizarDepara: (id: number, data: Partial<CreateDeparaPayload>) =>
    fetchClient<VinculoAnexoDepara>(`/vinculo-anexo/depara/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  excluirDepara: (id: number) =>
    fetchClient<{ message: string }>(`/vinculo-anexo/depara/${id}`, { method: 'DELETE' }),
};
