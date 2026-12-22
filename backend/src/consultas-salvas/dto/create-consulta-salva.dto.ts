import { IsInt, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateConsultaSalvaDto {
  @IsString()
  nome: string;

  @IsInt()
  apiIntegrationId: number;

  @IsString()
  entidade: string;

  @IsString()
  @IsOptional()
  idConsulta?: string;

  @IsObject()
  @IsOptional()
  parametros?: Record<string, unknown>;

  @IsString()
  @IsOptional()
  descricao?: string;
}
