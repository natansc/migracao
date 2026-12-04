export interface ErpIntegration {
  // O '?' no config resolve o erro. Ele indica que o parâmetro é opcional.
  autenticar(config?: any): Promise<any>;
  
  buscarContasAPagar(configDaApi: any, idConsultaDto?: string, parametrosDto?: any): Promise<any[]>;
}