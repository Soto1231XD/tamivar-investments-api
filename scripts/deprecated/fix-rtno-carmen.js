require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'carmen', mode: 'insensitive' } }
  })
  if (!prop) { console.error('Propiedad no encontrada'); return }
  console.log('Encontrada:', prop.nombre)

  const claves = ['F', 'A', 'M']
  const amounts = { F: 205000, A: 500000, M: 450000 }

  const investors = await prisma.investor.findMany({ where: { clave: { in: claves } } })
  const byId = {}
  for (const inv of investors) {
    amounts[inv.id] = amounts[inv.clave]
    byId[inv.clave] = inv.id
  }

  const investor_ids = claves.map(c => byId[c]).filter(Boolean)
  const investor_amounts = {}
  for (const c of claves) {
    if (byId[c]) investor_amounts[byId[c]] = amounts[c]
  }

  const inversion = 205000 + 500000 + 450000

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      venta:            null,
      investor_ids:     JSON.stringify(investor_ids),
      investor_amounts: JSON.stringify(investor_amounts),
      inversion,
    }
  })

  console.log(`✓ ${prop.nombre}`)
  console.log(`  Inversion total: $${inversion.toLocaleString('es-MX')}`)
  console.log(`  F=$205,000 | A=$500,000 | M=$450,000`)
  console.log(`  Precio de venta: eliminado`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
