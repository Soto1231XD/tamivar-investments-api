require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'carmen', mode: 'insensitive' } }
  })
  await prisma.property.update({
    where: { id: prop.id },
    data: { proceso: 'Se enderezo la demanda en contra de Karla Degollado. Ya se realizó el primer acercamiento con la ocupante. No hubo mucha apertura.' }
  })
  console.log('✓ Proceso actualizado')
}

main().catch(console.error).finally(() => prisma.$disconnect())
