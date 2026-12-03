import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateApiIntegrationDto } from './create-api-integration.dto';
export class UpdateApiIntegrationDto extends PartialType(OmitType(CreateApiIntegrationDto, ['userIds'] as const)) {}