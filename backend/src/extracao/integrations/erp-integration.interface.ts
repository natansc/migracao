export interface ErpIntegration {
  // Cada integração deve saber se autenticar e retornar o token/header
  autenticar(): Promise<any>; 
  
  // E deve saber buscar as contas a pagar e retornar um array de dados brutos
  buscarContasAPagar(idConsulta?: string, parametros?: any): Promise<any[]>;

}