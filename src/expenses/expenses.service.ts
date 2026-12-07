import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateExpenseDto, UpdateExpenseDto } from './dto/expense.dto'

@Injectable()
export class ExpensesService {
  constructor(private prisma: PrismaService) {}

  async findAll(propiedad_id?: string) {
    const rows = await this.prisma.expense.findMany({
      where: propiedad_id ? { propiedad_id } : undefined,
      include: { property: { select: { nombre: true } } },
      orderBy: [{ created_at: 'desc' }],
    })
    // Mapear property.nombre a propiedades.nombre para compatibilidad con el frontend
    return rows.map(r => ({
      ...r,
      propiedades: r.property ? { nombre: r.property.nombre } : null,
    }))
  }

  async findOne(id: string) {
    const exp = await this.prisma.expense.findUnique({ where: { id } })
    if (!exp) throw new NotFoundException('Gasto no encontrado')
    return exp
  }

  create(dto: CreateExpenseDto) {
    return this.prisma.expense.create({ data: dto })
  }

  async update(id: string, dto: UpdateExpenseDto) {
    await this.findOne(id)
    return this.prisma.expense.update({ where: { id }, data: dto })
  }

  async remove(id: string) {
    await this.findOne(id)
    return this.prisma.expense.delete({ where: { id } })
  }
}
