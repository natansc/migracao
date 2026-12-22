import type { PaginatedResponse } from "@/types/api-integration";
import type { ConsultaSalva, CreateConsultaSalvaPayload } from "@/types/consulta-salva";
import { fetchClient } from "./api-integrations";

export const consultasSalvasApi = {
  list: (params: {
    page?: number;
    limit?: number;
    search?: string;
    apiIntegrationId?: number;
    entidade?: string;
  }) => {
    const q = new URLSearchParams();
    if (params.page) q.append("page", String(params.page));
    if (params.limit) q.append("limit", String(params.limit));
    if (params.search) q.append("search", params.search);
    if (params.apiIntegrationId)
      q.append("apiIntegrationId", String(params.apiIntegrationId));
    if (params.entidade) q.append("entidade", params.entidade);
    return fetchClient<PaginatedResponse<ConsultaSalva>>(
      `/consultas-salvas?${q.toString()}`
    );
  },

  get: (id: number) =>
    fetchClient<ConsultaSalva>(`/consultas-salvas/${id}`),

  create: (data: CreateConsultaSalvaPayload) =>
    fetchClient<ConsultaSalva>("/consultas-salvas", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: number, data: Partial<CreateConsultaSalvaPayload>) =>
    fetchClient<ConsultaSalva>(`/consultas-salvas/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  remove: (id: number) =>
    fetchClient<{ message: string }>(`/consultas-salvas/${id}`, {
      method: "DELETE",
    }),
};
