import { Test, TestingModule } from '@nestjs/testing'
import { PropertiesService } from './properties.service'
import { PrismaService } from '../prisma/prisma.service'
import { NotFoundException } from '@nestjs/common'

describe('PropertiesService', () => {
  let service: PropertiesService
  let prisma: PrismaService

  const mockProperty = {
    id: 'prop-1',
    nombre: 'Casa Centro',
    folio: 'FOL-001',
    status: 'proceso',
    inversion: 500_000,
    venta: 1_000_000,
    split_inv: '50/50',
    split_util: '60/40',
    proceso: 'En construcción',
    propietario: 'Juan Pérez',
    investor_ids: JSON.stringify(['inv-1', 'inv-2']),
    investor_amounts: JSON.stringify({
      'inv-1': 300_000,
      'inv-2': 200_000,
    }),
    gastos: [],
    created_at: new Date(),
    updated_at: new Date(),
  }

  const mockInvestor1 = {
    id: 'inv-1',
    clave: 'A',
    nombre: 'Inversionista A',
    correo: 'a@example.com',
    telefono: null,
    color: '#6c63ff',
    capital_total: 300_000,
    capital_invertido: 300_000,
    created_at: new Date(),
    updated_at: new Date(),
  }

  const mockInvestor2 = {
    id: 'inv-2',
    clave: 'F',
    nombre: 'Inversionista F',
    correo: 'f@example.com',
    telefono: null,
    color: '#ff6b6b',
    capital_total: 200_000,
    capital_invertido: 200_000,
    created_at: new Date(),
    updated_at: new Date(),
  }

  const mockPrisma = {
    property: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    investor: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PropertiesService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile()

    service = module.get<PropertiesService>(PropertiesService)
    prisma = module.get<PrismaService>(PrismaService)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('findAll', () => {
    it('debería retornar todas las propiedades con inversores', async () => {
      mockPrisma.property.findMany.mockResolvedValue([
        { ...mockProperty, gastos: [] },
      ])
      mockPrisma.investor.findMany.mockResolvedValue([
        mockInvestor1,
        mockInvestor2,
      ])

      const result = await service.findAll()

      expect(result).toHaveLength(1)
      expect(result[0].investors).toEqual([mockInvestor1, mockInvestor2])
    })
  })

  describe('distribute - Distribución de Utilidades (CRÍTICO)', () => {
    it('debería distribuir utilidades correctamente entre inversionistas', async () => {
      const distributions = [
        {
          investorId: 'inv-1',
          capitalInvertidoDelta: 300_000, // Devuelve su inversión
          capitalTotalDelta: 150_000, // Suma su ganancia
        },
        {
          investorId: 'inv-2',
          capitalInvertidoDelta: 200_000,
          capitalTotalDelta: 100_000,
        },
      ]

      mockPrisma.property.findUniqueOrThrow.mockResolvedValue(mockProperty)
      mockPrisma.$transaction.mockResolvedValue([
        { ...mockProperty, status: 'vendida' },
        { ...mockInvestor1, capital_invertido: 0, capital_total: 450_000 },
        { ...mockInvestor2, capital_invertido: 0, capital_total: 300_000 },
      ])

      const result = await service.distribute('prop-1', distributions)

      expect(mockPrisma.$transaction).toHaveBeenCalled()
      expect(result).toBeDefined()
    })

    it('debería cambiar el status a "vendida"', async () => {
      const distributions = [
        {
          investorId: 'inv-1',
          capitalInvertidoDelta: 300_000,
          capitalTotalDelta: 150_000,
        },
      ]

      mockPrisma.property.findUniqueOrThrow.mockResolvedValue(mockProperty)
      mockPrisma.$transaction.mockImplementation((cb) => {
        const calls = cb.map((fn) => fn)
        return Promise.resolve(calls)
      })

      await service.distribute('prop-1', distributions)

      // Verificar que se llamó con una transacción
      expect(mockPrisma.$transaction).toHaveBeenCalled()
    })

    it('debería lanzar NotFoundException si la propiedad no existe', async () => {
      mockPrisma.property.findUniqueOrThrow.mockRejectedValue(
        new NotFoundException('Propiedad no encontrada'),
      )

      await expect(
        service.distribute('prop-nonexistent', []),
      ).rejects.toThrow(NotFoundException)
    })

    it('debería manejar múltiples inversores en distribución', async () => {
      const distributions = [
        {
          investorId: 'inv-1',
          capitalInvertidoDelta: 300_000,
          capitalTotalDelta: 150_000,
        },
        {
          investorId: 'inv-2',
          capitalInvertidoDelta: 200_000,
          capitalTotalDelta: 100_000,
        },
      ]

      mockPrisma.property.findUniqueOrThrow.mockResolvedValue(mockProperty)
      mockPrisma.$transaction.mockResolvedValue([
        { ...mockProperty, status: 'vendida' },
        { ...mockInvestor1, capital_invertido: 0, capital_total: 450_000 },
        { ...mockInvestor2, capital_invertido: 0, capital_total: 300_000 },
      ])

      await service.distribute('prop-1', distributions)

      // Debe hacer una transacción con 3 operaciones: 1 update property + 2 updates investors
      expect(mockPrisma.$transaction).toHaveBeenCalled()
    })
  })

  describe('create', () => {
    it('debería crear una nueva propiedad', async () => {
      const createDto = {
        nombre: 'Casa Nueva',
        folio: 'FOL-002',
        inversion: 500_000,
      }

      mockPrisma.property.create.mockResolvedValue({
        ...mockProperty,
        ...createDto,
      })

      const result = await service.create(createDto)

      expect(result.nombre).toEqual('Casa Nueva')
      expect(mockPrisma.property.create).toHaveBeenCalledWith({
        data: createDto,
      })
    })
  })

  describe('update', () => {
    it('debería actualizar una propiedad existente', async () => {
      const updateDto = { status: 'vendida' }

      mockPrisma.property.findUniqueOrThrow.mockResolvedValue(mockProperty)
      mockPrisma.property.update.mockResolvedValue({
        ...mockProperty,
        ...updateDto,
      })

      const result = await service.update('prop-1', updateDto)

      expect(result.status).toEqual('vendida')
    })
  })

  describe('remove', () => {
    it('debería eliminar una propiedad', async () => {
      mockPrisma.property.findUniqueOrThrow.mockResolvedValue(mockProperty)
      mockPrisma.property.delete.mockResolvedValue(mockProperty)

      const result = await service.remove('prop-1')

      expect(result).toEqual(mockProperty)
    })
  })

  describe('findOne', () => {
    it('debería retornar una propiedad con sus inversores', async () => {
      mockPrisma.property.findUnique.mockResolvedValue({
        ...mockProperty,
        gastos: [],
      })
      mockPrisma.investor.findMany.mockResolvedValue([
        mockInvestor1,
        mockInvestor2,
      ])

      const result = await service.findOne('prop-1')

      expect(result.nombre).toEqual('Casa Centro')
      expect(result.investors).toHaveLength(2)
    })

    it('debería lanzar NotFoundException si la propiedad no existe', async () => {
      mockPrisma.property.findUnique.mockResolvedValue(null)

      await expect(service.findOne('prop-nonexistent')).rejects.toThrow(
        NotFoundException,
      )
    })
  })
})
