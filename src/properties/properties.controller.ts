import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common'
import { PropertiesService } from './properties.service'
import { CreatePropertyDto, UpdatePropertyDto } from './dto/property.dto'
import { JwtAuthGuard } from '../auth/jwt.guard'

@UseGuards(JwtAuthGuard)
@Controller('api/properties')
export class PropertiesController {
  constructor(private service: PropertiesService) {}

  @Get()
  findAll() { return this.service.findAll() }

  @Get(':id')
  findOne(@Param('id') id: string) { return this.service.findOne(id) }

  @Post()
  create(@Body() dto: CreatePropertyDto) { return this.service.create(dto) }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePropertyDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id') id: string) { return this.service.remove(id) }

  @Post(':id/distribute')
  distribute(
    @Param('id') id: string,
    @Body() body: { distributions: { investorId: string; capitalInvertidoDelta: number; capitalTotalDelta: number }[] },
  ) {
    return this.service.distribute(id, body.distributions)
  }
}
