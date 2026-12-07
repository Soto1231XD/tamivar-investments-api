import { IsString, IsOptional, IsNumber } from 'class-validator'
import { PartialType } from '@nestjs/mapped-types'
import { Transform } from 'class-transformer'

export class CreateInvestorDto {
  @IsString()
  clave: string

  @IsString()
  nombre: string

  @IsOptional()
  @IsString()
  correo?: string

  @IsOptional()
  @IsString()
  telefono?: string

  @IsOptional()
  @IsString()
  color?: string

  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => (value != null ? Number(value) : undefined))
  capital_total?: number

  @IsOptional()
  @IsNumber()
  @Transform(({ value }) => (value != null ? Number(value) : undefined))
  capital_invertido?: number
}

export class UpdateInvestorDto extends PartialType(CreateInvestorDto) {}
