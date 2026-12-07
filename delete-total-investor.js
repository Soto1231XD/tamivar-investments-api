require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const inv = await prisma.investor.findUnique({ where: { clave: 'Total' } })
  if (!inv) { console.log('No encontrado'); return }
  await prisma.investor.delete({ where: { clave: 'Total' } })
  console.log('✓ Inversionista Total eliminado')
}

main().catch(console.error).finally(() => prisma.$disconnect())
