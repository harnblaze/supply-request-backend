import { Type } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsPositiveDecimalString } from '../../../common/validators/is-positive-decimal-string.decorator';

export class UpdateInvoiceDto {
  @ApiPropertyOptional({ maxLength: 256, example: 'ООО Ромашка' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  supplier?: string;

  @ApiPropertyOptional({ example: '12345.67', description: 'Decimal string' })
  @IsOptional()
  @Type(() => String)
  @IsString()
  @IsNotEmpty()
  @IsPositiveDecimalString()
  amount?: string;
}
