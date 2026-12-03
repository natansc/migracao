import { IsOptional, IsString, IsNumber, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
export class QueryApiIntegrationDto {
  @IsNumber() @Type(() => Number) @IsOptional() page?: number = 1;
  @IsNumber() @Type(() => Number) @IsOptional() limit?: number;
  @IsString() @IsOptional() search?: string;
  @IsUUID('4') @IsOptional() userId?: string;
}