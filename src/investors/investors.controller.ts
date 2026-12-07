import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common'
import { InvestorsService } from './investors.service'
import { CreateInvestorDto, UpdateInvestorDto } from './dto/investor.dto'
import { JwtAuthGuard } from '../auth/jwt.guard'

@UseGuards(JwtAuthGuard)
@Controller('api/investors')
export class InvestorsController {
  constructor(private service: InvestorsService) {}

  @Get()
  findAll() { return this.service.findAll() }

  @Get(':id')
  findOne(@Param('id') id: string) { return this.service.findOne(id) }

  @Post()
  create(@Body() dto: CreateInvestorDto) { return this.service.create(dto) }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateInvestorDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id') id: string) { return this.service.remove(id) }

  @Post(':id/withdrawal')
  withdrawal(@Param('id') id: string, @Body('monto') monto: number) {
    return this.service.withdrawal(id, Number(monto))
  }
}
