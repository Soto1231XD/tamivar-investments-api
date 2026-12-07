import { Test, TestingModule } from '@nestjs/testing'
import { AuthService } from './auth.service'
import { JwtService } from '@nestjs/jwt'
import { UnauthorizedException } from '@nestjs/common'

describe('AuthService', () => {
  let service: AuthService
  let jwtService: JwtService

  const mockJwtService = {
    sign: jest.fn(),
  }

  beforeEach(async () => {
    // Mock variables de entorno
    process.env.ADMIN_EMAIL = 'admin@tamivar.com'
    process.env.ADMIN_PASSWORD = 'password123'

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile()

    service = module.get<AuthService>(AuthService)
    jwtService = module.get<JwtService>(JwtService)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('login', () => {
    it('debería retornar un token si las credenciales son correctas', async () => {
      const token = 'jwt-token-abc123'
      mockJwtService.sign.mockReturnValue(token)

      const result = await service.login('admin@tamivar.com', 'password123')

      expect(result.token).toEqual(token)
      expect(result.user.email).toEqual('admin@tamivar.com')
      expect(mockJwtService.sign).toHaveBeenCalledWith({
        email: 'admin@tamivar.com',
        role: 'admin',
      })
    })

    it('debería lanzar UnauthorizedException si el email es incorrecto', async () => {
      await expect(
        service.login('wrong@email.com', 'password123'),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('debería lanzar UnauthorizedException si la contraseña es incorrecta', async () => {
      await expect(
        service.login('admin@tamivar.com', 'wrongpassword'),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('debería lanzar UnauthorizedException si email y contraseña son incorrectos', async () => {
      await expect(
        service.login('wrong@email.com', 'wrongpassword'),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('debería ser sensible a mayúsculas en el email', async () => {
      await expect(
        service.login('ADMIN@TAMIVAR.COM', 'password123'),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('debería ser sensible a mayúsculas en la contraseña', async () => {
      await expect(
        service.login('admin@tamivar.com', 'PASSWORD123'),
      ).rejects.toThrow(UnauthorizedException)
    })
  })

  describe('⚠️ Seguridad - Notas Importantes', () => {
    it('El auth actual solo soporta 1 usuario (hardcodeado)', () => {
      // Este test documenta una limitación conocida
      expect(process.env.ADMIN_EMAIL).toBeDefined()
      expect(process.env.ADMIN_PASSWORD).toBeDefined()
      // TODO: Migrar a tabla de usuarios con bcrypt
    })
  })
})
