export interface ErpIntegration {
  // Agora ambos precisam receber o config
  autenticar(config: any): Promise<any>; 
  
  // E o buscar também precisa receber o config no início
  buscarContasAPagar(configDaApi: any, idConsulta?: string, parametros?: any): Promise<any[]>;
}