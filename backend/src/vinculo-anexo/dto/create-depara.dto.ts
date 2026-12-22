import { IsString, IsIn } from 'class-validator';

export class CreateVinculoAnexoDepara {
  @IsString()
  entidade: string; // PROCESSO, VENDA, CONTRATO, etc.

  @IsString()
  @IsIn(['UAU', 'SIENGE', 'EXCEL'])
  origem: string;

  @IsString()
  @IsIn(['UAU', 'SIENGE'])
  destino: string;

  @IsString()
  campo: string; // empresa, obra, usuario, etc.

  @IsString()
  valorOrigem: string;

  @IsString()
  valorDestino: string;
}
