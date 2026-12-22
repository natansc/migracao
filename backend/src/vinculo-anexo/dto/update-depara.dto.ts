import { PartialType } from '@nestjs/mapped-types';
import { CreateVinculoAnexoDepara } from './create-depara.dto';

export class UpdateVinculoAnexoDepara extends PartialType(CreateVinculoAnexoDepara) {}
