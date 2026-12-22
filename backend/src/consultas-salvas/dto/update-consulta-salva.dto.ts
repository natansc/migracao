import { PartialType } from '@nestjs/mapped-types';
import { CreateConsultaSalvaDto } from './create-consulta-salva.dto';

export class UpdateConsultaSalvaDto extends PartialType(CreateConsultaSalvaDto) {}
