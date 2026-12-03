import { ApiIntegration, PaginatedResponse, CreateApiIntegrationPayload } from '@/types/api-integration';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function fetchClient<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  // Usa a chave de token do SEU projeto (tm_access_token)
  const token = typeof window !== 'undefined' ? localStorage.getItem('tm_access_token') : null;
  
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Erro na requisição');
  }

  return response.json();
}

export const apiIntegrationsApi = {
  list: (params: { page?: number; limit?: number; search?: string }) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', String(params.page));
    if (params.limit) query.append('limit', String(params.limit));
    if (params.search) query.append('search', params.search);
    return fetchClient<PaginatedResponse<ApiIntegration>>(`/api-integrations?${query.toString()}`);
  },
  
  get: (id: string) => fetchClient<ApiIntegration>(`/api-integrations/${id}`),
  
  create: (data: CreateApiIntegrationPayload) => 
    fetchClient<ApiIntegration>('/api-integrations', { method: 'POST', body: JSON.stringify(data) }),
  
  update: (id: string, data: Partial<CreateApiIntegrationPayload>) => 
    fetchClient<ApiIntegration>(`/api-integrations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  
  remove: (id: string) => 
    fetchClient<void>(`/api-integrations/${id}`, { method: 'DELETE' }),
};