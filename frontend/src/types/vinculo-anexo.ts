export type VinculoAnexoLote = {
  id: string;
  origem: string;
  destino: string;
  apiIntegrationOrigemId: number | null;
  apiIntegrationDestinoId: number | null;
  status: string;
  totalRegistros: number;
  processados: number;
  erros: number;
  createdAt: string;
  updatedAt: string;
};

export type VinculoAnexo = {
  id: number;
  loteId: string | null;
  origem: string;
  destino: string;
  entidade: string;
  chaveOrigem: string;
  chaveDestino: string | null;
  nomeArquivo: string | null;
  extensao: string | null;
  tamanhoBytes: number | null;
  tagOrigem: Record<string, unknown> | null;
  tagDestino: Record<string, unknown> | null;
  status: string;
  erroMsg: string | null;
  createdAt: string;
  updatedAt: string;
};

export type VinculoAnexoDepara = {
  id: number;
  entidade: string;
  origem: string;
  destino: string;
  campo: string;
  valorOrigem: string;
  valorDestino: string;
  createdAt: string;
  updatedAt: string;
};

export type VinculoAnexoLog = {
  id: number;
  loteId: string | null;
  vinculoAnexoId: number | null;
  nivel: string;
  mensagem: string;
  detalhes: Record<string, unknown> | null;
  createdAt: string;
};

export type CreateLotePayload = {
  origem: string;
  destino: string;
  apiIntegrationOrigemId?: number;
  apiIntegrationDestinoId?: number;
};

export type ExtrairAnexosPayload = {
  apiIntegrationOrigemId: number;
  apiIntegrationDestinoId: number;
  entidade: string;
  idConsulta?: string;
  parametros?: Record<string, unknown>;
};

export type CreateDeparaPayload = {
  entidade: string;
  origem: string;
  destino: string;
  campo: string;
  valorOrigem: string;
  valorDestino: string;
};
