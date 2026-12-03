import { IsArray, IsUUID } from 'class-validator';
export class AssociateUsersDto {
  @IsArray() @IsUUID('4', { each: true }) userIds: string[];
}