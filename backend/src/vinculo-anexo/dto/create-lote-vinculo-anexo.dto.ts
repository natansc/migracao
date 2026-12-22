import { IsString, IsIn, IsInt, IsOptional } from 'class-validator';

export class CreateLoteVinculoAnexoDto {
  @IsString()
  @IsIn(['UAU', 'SIENGE', 'EXCEL'])
  origem: string;

  @IsString()
  @IsIn(['UAU', 'SIENGE'])
  destino: string;

  @IsInt()
  @IsOptional()
  apiIntegrationOrigemId?: number;

  @IsInt()
  @IsOptional()
  apiIntegrationDestinoId?: number;
}
