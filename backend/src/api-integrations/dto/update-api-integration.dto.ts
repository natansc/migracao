import { PartialType } from '@nestjs/mapped-types';
import { CreateApiIntegrationDto } from './create-api-integration.dto';

export class UpdateApiIntegrationDto extends PartialType(CreateApiIntegrationDto) {
  // userIds não é aceito na atualização
}
