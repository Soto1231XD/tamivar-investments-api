import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { InvestorsModule } from './investors/investors.module'
import { PropertiesModule } from './properties/properties.module'
import { ExpensesModule } from './expenses/expenses.module'
import { ReportsModule } from './reports/reports.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    InvestorsModule,
    PropertiesModule,
    ExpensesModule,
    ReportsModule,
  ],
})
export class AppModule {}
