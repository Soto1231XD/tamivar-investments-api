require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'jardines del sur', mode: 'insensitive' } }
  })
  if (!prop) { console.error('Propiedad no encontrada'); return }
  console.log('Encontrada:', prop.nombre)

  let ids = []
  try { ids = JSON.parse(prop.investor_ids) } catch {}

  // Mantener los inversionistas pero poner todos los montos en 0
  const amounts = {}
  for (const id of ids) amounts[id] = 0

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      investor_amounts: JSON.stringify(amounts),
      inversion:        0,
    }
  })

  console.log(`✓ ${prop.nombre} — montos en $0 (${ids.length} inversionistas mantenidos)`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
