import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreatePropertyDto, UpdatePropertyDto } from './dto/property.dto'

@Injectable()
export class PropertiesService {
  constructor(private prisma: PrismaService) {}

  private async withInvestors(props: any[]) {
    const allInvestors = await this.prisma.investor.findMany()
    return props.map(p => {
      let ids: string[] = []
      try { ids = JSON.parse(p.investor_ids || '[]') } catch {}
      return {
        ...p,
        investors: allInvestors.filter(i => ids.includes(i.id)),
      }
    })
  }

  async findAll() {
    const props = await this.prisma.property.findMany({
      include: { gastos: true },
      orderBy: { created_at: 'asc' },
    })
    return this.withInvestors(props)
  }

  async findOne(id: string) {
    const prop = await this.prisma.property.findUnique({
      where: { id },
      include: { gastos: true },
    })
    if (!prop) throw new NotFoundException('Propiedad no encontrada')
    const [withInv] = await this.withInvestors([prop])
    return withInv
  }

  create(dto: CreatePropertyDto) {
    return this.prisma.property.create({ data: dto })
  }

  async update(id: string, dto: UpdatePropertyDto) {
    await this.prisma.property.findUniqueOrThrow({ where: { id } })
    return this.prisma.property.update({ where: { id }, data: dto })
  }

  async remove(id: string) {
    await this.prisma.property.findUniqueOrThrow({ where: { id } })
    return this.prisma.property.delete({ where: { id } })
  }

  async distribute(
    id: string,
    distributions: { investorId: string; capitalInvertidoDelta: number; capitalTotalDelta: number }[],
  ) {
    await this.prisma.property.findUniqueOrThrow({ where: { id } })
    return this.prisma.$transaction([
      this.prisma.property.update({ where: { id }, data: { status: 'vendida' } }),
      ...distributions.map(d =>
        this.prisma.investor.update({
          where: { id: d.investorId },
          data: {
            capital_invertido: { decrement: d.capitalInvertidoDelta },
            capital_total: { increment: d.capitalTotalDelta },
          },
        }),
      ),
    ])
  }
}
