require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const invI = await prisma.investor.findUnique({ where: { clave: 'I' } })
  if (!invI) { console.error('Inversionista I no encontrado'); return }

  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'americas', mode: 'insensitive' } }
  })
  if (!prop) { console.error('Las Américas no encontrada'); return }
  console.log('Propiedad:', prop.nombre)

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      investor_ids:     JSON.stringify([invI.id]),
      investor_amounts: JSON.stringify({ [invI.id]: 405000 }),
      inversion:        405000,
    }
  })
  console.log('✓ Las Américas → I=$405,000, inversión total=$405,000')

  // Recalcular capital_invertido de I desde todas las propiedades
  const allProps = await prisma.property.findMany()
  let totalInvertido = 0
  for (const p of allProps) {
    let a = {}; try { a = JSON.parse(p.investor_amounts || '{}') } catch {}
    totalInvertido += Number(a[invI.id] || 0)
  }
  const capitalTotal = invI.capital_total < totalInvertido ? totalInvertido : invI.capital_total
  await prisma.investor.update({
    where: { id: invI.id },
    data: { capital_invertido: totalInvertido, capital_total: capitalTotal }
  })
  console.log(`✓ Inversionista I: capital_invertido=$${totalInvertido.toLocaleString('es-MX')} capital_total=$${capitalTotal.toLocaleString('es-MX')}`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
