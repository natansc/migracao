import { ApiIntegration, PaginatedResponse, CreateApiIntegrationPayload } from '@/types/api-integration';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function fetchClient<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  // Usa a chave de token do SEU projeto (tm_access_token)
  const token = typeof window !== 'undefined' ? localStorage.getItem('tm_access_token') : null;
  
  // Verifica se é envio de arquivo (FormData) para não forçar o Content-Type
  const isFormData = options.body instanceof FormData;
  
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });

    // Se a sessão expirou ou o token é inválido
    if (response.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tm_access_token');
        localStorage.setItem('tm_logout_msg', 'Sua sessão expirou. Faça login novamente.');
        window.location.href = '/login';
      }
      throw new Error('Sessão expirada');
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || 'Erro na requisição');
    }

    // Se a resposta não tiver conteúdo (ex: DELETE)
    if (response.status === 204) return {} as T;

    return response.json();
  } catch (error: any) {
    // TypeError geralmente indica falha de rede (Backend offline)
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('tm_access_token');
        localStorage.setItem('tm_logout_msg', 'O servidor está offline. Por favor, faça login novamente.');
        window.location.href = '/login';
      }
      throw new Error('Servidor offline');
    }
    throw error;
  }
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