export interface ConsultaSalva {
  id: number;
  nome: string;
  apiIntegrationId: number;
  apiIntegration: { id: number; name: string; tipoErp: string | null };
  entidade: string;
  idConsulta: string | null;
  parametros: Record<string, unknown> | null;
  descricao: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateConsultaSalvaPayload {
  nome: string;
  apiIntegrationId: number;
  entidade: string;
  idConsulta?: string;
  parametros?: Record<string, unknown>;
  descricao?: string;
}
