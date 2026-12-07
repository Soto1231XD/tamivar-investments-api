import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateInvestorDto, UpdateInvestorDto } from './dto/investor.dto'

@Injectable()
export class InvestorsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.investor.findMany({ orderBy: { created_at: 'asc' } })
  }

  async findOne(id: string) {
    const inv = await this.prisma.investor.findUnique({ where: { id } })
    if (!inv) throw new NotFoundException('Inversionista no encontrado')
    return inv
  }

  create(dto: CreateInvestorDto) {
    return this.prisma.investor.create({ data: dto })
  }

  async update(id: string, dto: UpdateInvestorDto) {
    await this.findOne(id)
    return this.prisma.investor.update({ where: { id }, data: dto })
  }

  async remove(id: string) {
    await this.findOne(id)
    return this.prisma.investor.delete({ where: { id } })
  }

  async withdrawal(id: string, monto: number) {
    const inv = await this.findOne(id)
    const disponible = inv.capital_total - inv.capital_invertido
    if (monto <= 0 || monto > disponible) {
      throw new BadRequestException('Monto inválido o mayor al capital disponible')
    }
    return this.prisma.investor.update({
      where: { id },
      data: { capital_total: { decrement: monto } },
    })
  }
}
