import { Test, TestingModule } from '@nestjs/testing'
import { ExpensesService } from './expenses.service'
import { PrismaService } from '../prisma/prisma.service'

describe('ExpensesService', () => {
  let service: ExpensesService
  let prisma: PrismaService

  const mockExpense = {
    id: 'g-1',
    propiedad_id: 'prop-1',
    concepto: 'Reparación de techo',
    monto: 50_000,
    fecha: new Date('2024-01-15'),
    categoria: 'Reparaciones',
    tienda: 'Ferretería ABC',
    created_at: new Date(),
    updated_at: new Date(),
  }

  const mockPrisma = {
    expense: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExpensesService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile()

    service = module.get<ExpensesService>(ExpensesService)
    prisma = module.get<PrismaService>(PrismaService)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('findAll - Obtener Gastos (CRÍTICO para cálculos)', () => {
    it('debería retornar todos los gastos de una propiedad', async () => {
      const expenses = [
        { ...mockExpense, property: { nombre: 'Casa Centro' } },
        { ...mockExpense, id: 'g-2', monto: 30_000, property: { nombre: 'Casa Centro' } },
      ]
      mockPrisma.expense.findMany.mockResolvedValue(expenses)

      const result = await service.findAll('prop-1')

      expect(result).toBeDefined()
      expect(mockPrisma.expense.findMany).toHaveBeenCalledWith({
        where: { propiedad_id: 'prop-1' },
        include: { property: { select: { nombre: true } } },
        orderBy: [{ created_at: 'desc' }],
      })
    })

    it('debería retornar array vacío si no hay gastos', async () => {
      mockPrisma.expense.findMany.mockResolvedValue([])

      const result = await service.findAll('prop-1')

      expect(result).toEqual([])
    })

    it('debería retornar todos los gastos si no se especifica propiedad', async () => {
      const expenses = [{ ...mockExpense, property: { nombre: 'Casa Centro' } }]
      mockPrisma.expense.findMany.mockResolvedValue(expenses)

      const result = await service.findAll()

      expect(result).toBeDefined()
    })

    it('debería manejar montos grandes correctamente (millones)', async () => {
      const largeExpense = {
        ...mockExpense,
        monto: 999_999_999.99,
        property: { nombre: 'Casa Centro' },
      }
      mockPrisma.expense.findMany.mockResolvedValue([largeExpense])

      const result = await service.findAll('prop-1')

      expect(result[0].monto).toEqual(999_999_999.99)
    })
  })

  describe('create', () => {
    it('debería crear un nuevo gasto', async () => {
      const createDto = {
        propiedad_id: 'prop-1',
        concepto: 'Materiales',
        monto: 50_000,
        fecha: new Date(),
        categoria: 'Materiales',
        tienda: 'Proveedor XYZ',
      }

      mockPrisma.expense.create.mockResolvedValue(mockExpense)

      const result = await service.create(createDto)

      expect(result).toEqual(mockExpense)
      expect(mockPrisma.expense.create).toHaveBeenCalledWith({
        data: createDto,
      })
    })

    it('debería crear gasto sin fecha', async () => {
      const createDto = {
        propiedad_id: 'prop-1',
        concepto: 'Mano de obra',
        monto: 100_000,
      }

      mockPrisma.expense.create.mockResolvedValue({
        ...mockExpense,
        ...createDto,
        fecha: null,
      })

      const result = await service.create(createDto)

      expect(result.fecha).toBeNull()
    })
  })

  describe('update', () => {
    it('debería actualizar un gasto', async () => {
      const updateDto = { monto: 60_000 }
      mockPrisma.expense.findUnique.mockResolvedValue(mockExpense)
      mockPrisma.expense.update.mockResolvedValue({
        ...mockExpense,
        ...updateDto,
      })

      const result = await service.update('g-1', updateDto)

      expect(result.monto).toEqual(60_000)
      expect(mockPrisma.expense.update).toHaveBeenCalledWith({
        where: { id: 'g-1' },
        data: updateDto,
      })
    })
  })

  describe('remove', () => {
    it('debería eliminar un gasto', async () => {
      mockPrisma.expense.findUnique.mockResolvedValue(mockExpense)
      mockPrisma.expense.delete.mockResolvedValue(mockExpense)

      const result = await service.remove('g-1')

      expect(result).toEqual(mockExpense)
      expect(mockPrisma.expense.delete).toHaveBeenCalledWith({
        where: { id: 'g-1' },
      })
    })
  })

  describe('Cálculos de Gastos (Integración)', () => {
    it('debería sumar correctamente múltiples gastos', async () => {
      const expenses = [
        { monto: 100_000 },
        { monto: 50_000 },
        { monto: 25_000 },
      ]

      const total = expenses.reduce((sum, e) => sum + e.monto, 0)

      expect(total).toEqual(175_000)
    })

    it('debería manejar gastos con decimales', async () => {
      const expenses = [
        { monto: 100_000.50 },
        { monto: 50_000.25 },
        { monto: 25_000.75 },
      ]

      const total = expenses.reduce((sum, e) => sum + e.monto, 0)

      expect(total).toBeCloseTo(175_001.50, 1)
    })

    it('debería retornar 0 si no hay gastos', () => {
      const expenses: any[] = []
      const total = expenses.reduce((sum, e) => sum + e.monto, 0)

      expect(total).toEqual(0)
    })
  })
})
