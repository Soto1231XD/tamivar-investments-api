require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const invF = await prisma.investor.findUnique({ where: { clave: 'F' } })
  if (!invF) { console.log('Inversionista F no encontrado'); return }

  const properties = await prisma.property.findMany()
  let total = 0
  const rows = []

  for (const p of properties) {
    let ids = []; try { ids = JSON.parse(p.investor_ids || '[]') } catch {}
    if (!ids.includes(invF.id)) continue

    let amounts = {}; try { amounts = JSON.parse(p.investor_amounts || '{}') } catch {}
    const monto = amounts[invF.id] || 0
    total += monto
    rows.push({ nombre: p.nombre, monto })
  }

  console.log('\nInversionista F — inversiones por propiedad:\n')
  rows.forEach(r => {
    const fmt = r.monto.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    console.log(`  ${r.nombre.padEnd(50)} $${fmt}`)
  })
  console.log('\n' + '─'.repeat(65))
  console.log(`  ${'TOTAL'.padEnd(50)} $${total.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
  console.log(`\n  En BD: capital_total=$${invF.capital_total}  capital_invertido=$${invF.capital_invertido}`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
