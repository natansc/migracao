import { IsOptional, IsNumber, Min, Max, IsUUID, Type, ValidationMetadata, hydrate } from 'class-validator';
import { Transform, Type as TransformType } from 'class-transformer';

export class QueryApiIntegrationDto {
  @Transform(({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 1;
  })
  @IsNumber()
  @Min(1, { message: 'A página deve ser maior ou igual a 1.' })
  page: number = 1;

  @Transform(({ value }) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 10;
  })
  @IsNumber()
  @Min(1, { message: 'O limite deve ser maior ou igual a 1.' })
  @Max(50, { message: 'O limite não pode ser maior que 50.' })
  limit: number = 10;

  @IsOptional()
  @IsUUID('4', { message: 'O parâmetro search deve ser um UUID válido.' })
  search?: string;

  @IsOptional()
  @IsUUID('4', { message: 'O userId deve ser um UUID válido.' })
  userId?: string;
}
