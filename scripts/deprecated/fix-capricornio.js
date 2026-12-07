require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'capricornio', mode: 'insensitive' } }
  })
  if (!prop) { console.error('Propiedad no encontrada'); return }
  console.log('Encontrada:', prop.nombre)

  const invA = await prisma.investor.findUnique({ where: { clave: 'A' } })
  if (!invA) { console.error('Inversionista A no encontrado'); return }

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      investor_ids:     JSON.stringify([invA.id]),
      investor_amounts: JSON.stringify({ [invA.id]: 152642 }),
      inversion:        152642,
    }
  })

  console.log(`✓ ${prop.nombre}`)
  console.log(`  A=$152,642.00 | Inversión total: $152,642.00`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
