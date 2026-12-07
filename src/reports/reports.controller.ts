import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common'
import { Response } from 'express'
import { ReportsService } from './reports.service'
import { JwtAuthGuard } from '../auth/jwt.guard'

@UseGuards(JwtAuthGuard)
@Controller('api/reports')
export class ReportsController {
  constructor(private service: ReportsService) {}

  @Get('sale/:id')
  async saleReport(@Param('id') id: string, @Res() res: Response) {
    const buffer = await this.service.generateSaleReport(id)
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="reporte-venta.xlsx"`,
      'Content-Length': buffer.length,
    })
    res.send(buffer)
  }
}
