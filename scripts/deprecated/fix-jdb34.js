require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: '#34', mode: 'insensitive' } }
  })
  if (!prop) { console.error('Propiedad no encontrada'); return }
  console.log('Encontrada:', prop.nombre)

  const investors = await prisma.investor.findMany({ where: { clave: { in: ['A', 'AD'] } } })
  const byId = {}
  for (const inv of investors) byId[inv.clave] = inv.id

  const amounts = { A: 450000, AD: 250000 }
  const investor_ids = ['A', 'AD'].map(c => byId[c]).filter(Boolean)
  const investor_amounts = {}
  for (const c of ['A', 'AD']) if (byId[c]) investor_amounts[byId[c]] = amounts[c]

  const inversion = 450000 + 250000

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      investor_ids:     JSON.stringify(investor_ids),
      investor_amounts: JSON.stringify(investor_amounts),
      inversion,
    }
  })

  console.log(`✓ ${prop.nombre}`)
  console.log(`  A=$450,000 | AD=$250,000 | Total: $${inversion.toLocaleString('es-MX')}`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
