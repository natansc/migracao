import { IsArray, IsUUID, ArrayNotEmpty } from 'class-validator';

export class AssociateUsersDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'A lista de IDs de usuário não pode estar vazia.' })
  @IsUUID('4', { each: true, message: 'Todos os IDs de usuário devem ser UUIDs válidos.' })
  userIds: string[];
}
