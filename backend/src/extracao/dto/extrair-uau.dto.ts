import { IsString, IsOptional, IsObject } from 'class-validator';

export class ExtrairUauDto {
  @IsString()
  @IsOptional() // <-- Agora é opcional
  idConsulta?: string;

  @IsObject()
  @IsOptional()
  parametros?: Record<string, any>;
}