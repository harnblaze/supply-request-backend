import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IsPositiveDecimalString } from '../../../common/validators/is-positive-decimal-string.decorator';

export class CreateInvoiceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  applicationId!: string;

  @ApiProperty({ maxLength: 256, example: 'ООО Ромашка' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  supplier!: string;

  // Prisma Decimal accepts string/number; we validate + keep as string for stable JSON.
  @ApiProperty({ example: '12345.67', description: 'Decimal string' })
  @Type(() => String)
  @IsString()
  @IsNotEmpty()
  @IsPositiveDecimalString()
  amount!: string;
}
