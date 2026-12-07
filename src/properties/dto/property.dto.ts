import { IsString, IsOptional, IsNumber } from 'class-validator'
import { PartialType } from '@nestjs/mapped-types'
import { Transform } from 'class-transformer'

export class CreatePropertyDto {
  @IsString()
  nombre: string

  @IsOptional()
  @IsString()
  folio?: string

  @IsOptional()
  @IsString()
  status?: string

  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => (value != null ? Number(value) : undefined))
  inversion?: number

  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => (value != null ? Number(value) : undefined))
  venta?: number

  @IsOptional()
  @IsString()
  split_inv?: string

  @IsOptional()
  @IsString()
  split_util?: string

  @IsOptional()
  @IsString()
  proceso?: string

  @IsOptional()
  @IsString()
  propietario?: string

  @IsOptional()
  @IsString()
  investor_ids?: string
}

export class UpdatePropertyDto extends PartialType(CreatePropertyDto) {}
