import {
  IsString,
  IsOptional,
  IsUrl,
  MinLength,
  MaxLength,
  IsInt,
  IsArray,
  IsUUID,
  ArrayNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateApiIntegrationDto {
  @IsString()
  @MinLength(3, { message: 'O nome deve ter no mínimo 3 caracteres.' })
  @MaxLength(100, { message: 'O nome não pode ter mais de 100 caracteres.' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'A descrição não pode ter mais de 255 caracteres.' })
  description?: string;

  @IsUrl({}, { message: 'Host deve ser uma URL válida.' })
  @IsString()
  @MaxLength(255)
  host: string;

  @IsString()
  @MaxLength(100, { message: 'O usuário não pode ter mais de 100 caracteres.' })
  username: string;

  @IsString()
  @MinLength(6, { message: 'A senha deve ter no mínimo 6 caracteres.' })
  password: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  token?: string;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true, message: 'Todos os IDs de usuário devem ser UUIDs válidos.' })
  userIds?: string[];
}
