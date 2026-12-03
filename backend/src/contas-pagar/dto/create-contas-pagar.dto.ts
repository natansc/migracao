import { IsString, IsNotEmpty, IsNumber, IsDateString, IsOptional } from 'class-validator';

export class CreateContaPagarDto {
  @IsString()
  @IsOptional()
  origem?: string = 'MANUAL';

  @IsString()
  @IsOptional()
  chaveOrigem?: string;

  @IsString()
  @IsNotEmpty({ message: 'O nome do fornecedor é obrigatório.' })
  fornecedorNome: string;

  @IsString()
  @IsOptional()
  fornecedorDoc?: string;

  @IsString()
  @IsOptional()
  descricao?: string;

  @IsNumber({}, { message: 'O valor deve ser um número.' })
  @IsNotEmpty({ message: 'O valor é obrigatório.' })
  valor: number;

  @IsDateString({}, { message: 'Data de vencimento inválida.' })
  @IsNotEmpty({ message: 'A data de vencimento é obrigatória.' })
  dataVencimento: string;

  @IsDateString({}, { message: 'Data de emissão inválida.' })
  @IsOptional()
  dataEmissao?: string;

  @IsString()
  @IsNotEmpty({ message: 'O status é obrigatório.' })
  status: string;
}