require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  // ─── 1. Agregar 2 gastos faltantes en SM 101 ───────────────────────────────
  const sm101 = await prisma.property.findFirst({
    where: { nombre: { contains: 'supermanzana 101', mode: 'insensitive' } }
  })
  if (!sm101) { console.error('SM 101 no encontrada'); return }

  await prisma.expense.createMany({
    data: [
      {
        propiedad_id: sm101.id,
        fecha:        null,
        tienda:       'Cerrajero',
        concepto:     '—',
        monto:        1500,
        categoria:    'remodelacion',
      },
      {
        propiedad_id: sm101.id,
        fecha:        new Date('2025-10-30'),
        tienda:       'Actuario',
        concepto:     '—',
        monto:        600,
        categoria:    'legal',
      },
    ]
  })
  console.log('✓ SM 101 — 2 gastos agregados ($1,500 Cerrajero + $600 Actuario)')

  // ─── 2. Recalcular inversion = suma de investor_amounts en TODAS las propiedades ──
  const properties = await prisma.property.findMany()
  let updated = 0

  for (const p of properties) {
    let amounts = {}
    try { amounts = JSON.parse(p.investor_amounts || '{}') } catch {}

    const ids = Object.keys(amounts)
    if (ids.length === 0) continue  // sin datos de inversionistas, no tocar

    const suma = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0)

    if (Math.abs(suma - (p.inversion || 0)) < 0.01) continue  // ya está bien

    await prisma.property.update({
      where: { id: p.id },
      data:  { inversion: suma }
    })
    console.log(`  ✓ ${p.nombre}: inversion corregida $${(p.inversion||0).toLocaleString('es-MX')} → $${suma.toLocaleString('es-MX')}`)
    updated++
  }

  if (updated === 0) console.log('  (todas las inversiones ya estaban correctas)')
  console.log(`\n✅ Listo — ${updated} propiedad(es) con inversión recalculada`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
