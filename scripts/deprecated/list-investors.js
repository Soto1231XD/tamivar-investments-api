require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
prisma.investor.findMany().then(r => {
  r.forEach(i => console.log(i.clave.padEnd(8), i.nombre, `  total=${i.capital_total} invertido=${i.capital_invertido}`))
}).finally(() => prisma.$disconnect())
