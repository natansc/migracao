import { IsInt, IsString, IsOptional, IsObject } from 'class-validator';

export class ExtrairAnexosDto {
  @IsInt()
  apiIntegrationOrigemId: number;

  @IsInt()
  apiIntegrationDestinoId: number;

  @IsString()
  entidade: string; // PROCESSO, VENDA, CONTRATO, etc.

  @IsString()
  @IsOptional()
  idConsulta?: string; // UAU: id da consulta geral

  @IsObject()
  @IsOptional()
  parametros?: Record<string, unknown>; // UAU: params da consulta / Sienge: { billIds: number[] }
}
