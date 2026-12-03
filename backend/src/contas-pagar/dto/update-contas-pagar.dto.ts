import { PartialType } from '@nestjs/mapped-types';
import { CreateContaPagarDto } from './create-contas-pagar.dto';

export class UpdateContaPagarDto extends PartialType(CreateContaPagarDto) {}