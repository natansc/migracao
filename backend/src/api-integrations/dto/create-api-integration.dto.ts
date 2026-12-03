import { IsString, IsNotEmpty, IsUrl, MinLength, IsOptional, IsArray, IsNumber, IsObject } from 'class-validator';

export class CreateApiIntegrationDto {
  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @MinLength(3, { message: 'O nome deve ter no mínimo 3 caracteres.' })
  name: string;
  
  @IsString({ message: 'A descrição deve ser um texto.' })
  @IsOptional()
  description?: string;

  @IsUrl({}, { message: 'O host deve ser uma URL válida (ex: https://api.exemplo.com).' })
  @IsNotEmpty({ message: 'O host é obrigatório.' })
  host: string;

  @IsString({ message: 'O usuário deve ser um texto.' })
  @IsNotEmpty({ message: 'O usuário é obrigatório.' })
  username: string;

  @IsString({ message: 'A senha deve ser um texto.' })
  @MinLength(6, { message: 'A senha deve ter no mínimo 6 caracteres.' })
  password: string;

  @IsString({ message: 'O token deve ser um texto.' })
  @IsOptional()
  token?: string;

  @IsArray({ message: 'Os usuários devem ser uma lista.' })
  @IsNumber({}, { each: true, message: 'ID de usuário inválido.' })
  @IsOptional()
  userIds?: number[];
  
  @IsObject()
  @IsOptional()
  configuracaoExtracao?: Record<string, any>;
}