import { Test, TestingModule } from '@nestjs/testing'
import { InvestorsService } from './investors.service'
import { PrismaService } from '../prisma/prisma.service'
import { BadRequestException, NotFoundException } from '@nestjs/common'

describe('InvestorsService', () => {
  let service: InvestorsService
  let prisma: PrismaService

  const mockInvestor = {
    id: 'inv-1',
    clave: 'A',
    nombre: 'Inversionista A',
    correo: 'a@example.com',
    telefono: '1234567890',
    color: '#6c63ff',
    capital_total: 500_000,
    capital_invertido: 100_000,
    created_at: new Date(),
    updated_at: new Date(),
  }

  const mockPrisma = {
    investor: {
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
        InvestorsService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile()

    service = module.get<InvestorsService>(InvestorsService)
    prisma = module.get<PrismaService>(PrismaService)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('findAll', () => {
    it('debería retornar todos los inversionistas ordenados por fecha de creación', async () => {
      const investors = [mockInvestor, { ...mockInvestor, id: 'inv-2', clave: 'B' }]
      mockPrisma.investor.findMany.mockResolvedValue(investors)

      const result = await service.findAll()

      expect(result).toEqual(investors)
      expect(mockPrisma.investor.findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'asc' },
      })
    })
  })

  describe('findOne', () => {
    it('debería retornar un inversionista por ID', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(mockInvestor)

      const result = await service.findOne('inv-1')

      expect(result).toEqual(mockInvestor)
      expect(mockPrisma.investor.findUnique).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
      })
    })

    it('debería lanzar NotFoundException si el inversionista no existe', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(null)

      await expect(service.findOne('inv-nonexistent')).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('create', () => {
    it('debería crear un nuevo inversionista', async () => {
      const createDto = {
        clave: 'A',
        nombre: 'Inversionista A',
        correo: 'a@example.com',
      }

      mockPrisma.investor.create.mockResolvedValue(mockInvestor)

      const result = await service.create(createDto)

      expect(result).toEqual(mockInvestor)
      expect(mockPrisma.investor.create).toHaveBeenCalledWith({
        data: createDto,
      })
    })
  })

  describe('update', () => {
    it('debería actualizar un inversionista existente', async () => {
      const updateDto = { nombre: 'Nuevo Nombre' }
      mockPrisma.investor.findUnique.mockResolvedValue(mockInvestor)
      mockPrisma.investor.update.mockResolvedValue({
        ...mockInvestor,
        ...updateDto,
      })

      const result = await service.update('inv-1', updateDto)

      expect(result.nombre).toEqual('Nuevo Nombre')
      expect(mockPrisma.investor.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: updateDto,
      })
    })

    it('debería lanzar NotFoundException si el inversionista no existe', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(null)

      await expect(service.update('inv-nonexistent', {})).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('remove', () => {
    it('debería eliminar un inversionista', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(mockInvestor)
      mockPrisma.investor.delete.mockResolvedValue(mockInvestor)

      const result = await service.remove('inv-1')

      expect(result).toEqual(mockInvestor)
      expect(mockPrisma.investor.delete).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
      })
    })

    it('debería lanzar NotFoundException si el inversionista no existe', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(null)

      await expect(service.remove('inv-nonexistent')).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  describe('withdrawal - Retiro de Capital (CRÍTICO)', () => {
    it('debería permitir retiro cuando hay capital disponible', async () => {
      const investor = {
        ...mockInvestor,
        capital_total: 500_000,
        capital_invertido: 100_000, // Disponible: 400_000
      }

      mockPrisma.investor.findUnique.mockResolvedValue(investor)
      mockPrisma.investor.update.mockResolvedValue({
        ...investor,
        capital_total: 400_000, // Después del retiro de 100_000
      })

      const result = await service.withdrawal('inv-1', 100_000)

      expect(result.capital_total).toEqual(400_000)
      expect(mockPrisma.investor.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: {
          capital_total: { decrement: 100_000 },
        },
      })
    })

    it('debería rechazar retiro si monto es negativo', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(mockInvestor)

      await expect(service.withdrawal('inv-1', -100)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('debería rechazar retiro si monto es 0', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(mockInvestor)

      await expect(service.withdrawal('inv-1', 0)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('debería rechazar retiro si excede capital disponible', async () => {
      const investor = {
        ...mockInvestor,
        capital_total: 500_000,
        capital_invertido: 100_000, // Disponible: 400_000
      }

      mockPrisma.investor.findUnique.mockResolvedValue(investor)

      // Intentar retirar 500_000 cuando solo hay 400_000 disponibles
      await expect(service.withdrawal('inv-1', 500_000)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('debería permitir retiro máximo (todo el capital disponible)', async () => {
      const investor = {
        ...mockInvestor,
        capital_total: 500_000,
        capital_invertido: 100_000, // Disponible: 400_000
      }

      mockPrisma.investor.findUnique.mockResolvedValue(investor)
      mockPrisma.investor.update.mockResolvedValue({
        ...investor,
        capital_total: 100_000, // Después del retiro máximo
      })

      const result = await service.withdrawal('inv-1', 400_000)

      expect(result.capital_total).toEqual(100_000)
    })

    it('debería lanzar NotFoundException si el inversionista no existe', async () => {
      mockPrisma.investor.findUnique.mockResolvedValue(null)

      await expect(service.withdrawal('inv-nonexistent', 100_000)).rejects.toThrow(
        NotFoundException,
      )
    })
  })
})
