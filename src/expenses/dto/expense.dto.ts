import { IsString, IsOptional, IsNumber } from 'class-validator'
import { PartialType } from '@nestjs/mapped-types'
import { Transform } from 'class-transformer'

export class CreateExpenseDto {
  @IsString()
  propiedad_id: string

  @IsString()
  concepto: string

  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => (value != null ? Number(value) : undefined))
  monto?: number

  @IsOptional()
  @Transform(({ value }) => (value ? new Date(value) : undefined))
  fecha?: Date

  @IsOptional()
  @IsString()
  categoria?: string

  @IsOptional()
  @IsString()
  tienda?: string
}

export class UpdateExpenseDto extends PartialType(CreateExpenseDto) {}
