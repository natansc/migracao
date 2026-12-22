import { IsInt } from 'class-validator';

export class EnviarLoteDto {
  @IsInt()
  apiIntegrationOrigemId: number;

  @IsInt()
  apiIntegrationDestinoId: number;
}
