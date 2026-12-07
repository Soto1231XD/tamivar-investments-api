require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const propId = 'cmsrt1hj00009vu7wm3ajt6d9'

  const gastos = [
    { concepto: 'Cerrajero',  tienda: 'Cerrajero', monto: 1500, fecha: null          },
    { concepto: 'Actuario',   tienda: 'Actuario',  monto: 600,  fecha: '2025-10-30'  },
  ]

  for (const g of gastos) {
    const created = await prisma.expense.create({
      data: {
        propiedad_id: propId,
        concepto:     g.concepto,
        tienda:       g.tienda,
        monto:        g.monto,
        fecha:        g.fecha ? new Date(g.fecha) : null,
        categoria:    'otros',
      }
    })
    console.log(`  ✓ ${g.concepto} — $${g.monto.toLocaleString('es-MX')}  (id: ${created.id})`)
  }

  const total = await prisma.expense.count({ where: { propiedad_id: propId } })
  console.log(`\nTotal gastos SM101: ${total}`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
