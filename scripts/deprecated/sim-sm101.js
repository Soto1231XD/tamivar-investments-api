require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'supermanzana', mode: 'insensitive' } }
  })
  if (!prop) { console.log('No encontrada'); return }

  const gastos = await prisma.gasto.findMany({ where: { propiedad_id: prop.id } })
  const totalGastos = gastos.reduce((s, g) => s + (g.monto || 0), 0)

  const investors = await prisma.investor.findMany()
  const byId = {}
  investors.forEach(i => { byId[i.id] = i })

  let amounts = {}
  try { amounts = JSON.parse(prop.investor_amounts || '{}') } catch {}
  let ids = []
  try { ids = JSON.parse(prop.investor_ids || '[]') } catch {}

  console.log('\n=== SUPERMANZANA 101 ===')
  console.log(`Inversión registrada : $${(prop.inversion||0).toLocaleString('es-MX')}`)
  console.log(`Gastos registrados   : $${totalGastos.toLocaleString('es-MX')}`)
  console.log(`Split utilidad       : ${prop.split_util}`)
  console.log(`Precio de venta      : ${prop.venta ? '$'+prop.venta.toLocaleString('es-MX') : 'Sin definir'}`)
  console.log(`Status               : ${prop.status}`)
  console.log('\nInversionistas:')
  for (const id of ids) {
    const inv = byId[id]
    if (inv) console.log(`  ${inv.clave.padEnd(6)} $${(amounts[id]||0).toLocaleString('es-MX', {minimumFractionDigits:2})}`)
  }
  console.log(`\nTotal gastos registrados: $${totalGastos.toLocaleString('es-MX')}`)
  console.log(`Gastos count: ${gastos.length}`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
