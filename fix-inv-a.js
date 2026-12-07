require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const invA = await prisma.investor.findUnique({ where: { clave: 'A' } })
  if (!invA) { console.error('Inversionista A no encontrado'); return }

  // ─── 1. LOS HEROES — quitar a A (inversión congelada, no se cuenta) ─────────
  const heroes = await prisma.property.findFirst({ where: { nombre: { contains: 'heroes', mode: 'insensitive' } } })
  {
    let ids = []; try { ids = JSON.parse(heroes.investor_ids || '[]') } catch {}
    let amounts = {}; try { amounts = JSON.parse(heroes.investor_amounts || '{}') } catch {}

    ids = ids.filter(id => id !== invA.id)
    delete amounts[invA.id]
    const inversion = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0)

    await prisma.property.update({
      where: { id: heroes.id },
      data: { investor_ids: JSON.stringify(ids), investor_amounts: JSON.stringify(amounts), inversion }
    })
    console.log(`✓ LOS HEROES — A removido (inversión congelada)`)
    console.log(`  Nueva inversión total: $${inversion.toLocaleString('es-MX')}`)
  }

  // ─── 2. PAQUETE — agregar A con $250,000 ────────────────────────────────────
  const paquete = await prisma.property.findFirst({ where: { nombre: { contains: 'haciendas', mode: 'insensitive' } } })
  {
    let ids = []; try { ids = JSON.parse(paquete.investor_ids || '[]') } catch {}
    let amounts = {}; try { amounts = JSON.parse(paquete.investor_amounts || '{}') } catch {}

    if (!ids.includes(invA.id)) ids.push(invA.id)
    amounts[invA.id] = 250000
    const inversion = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0)

    await prisma.property.update({
      where: { id: paquete.id },
      data: { investor_ids: JSON.stringify(ids), investor_amounts: JSON.stringify(amounts), inversion }
    })
    console.log(`\n✓ PAQUETE — A agregado con $250,000`)
    console.log(`  Nueva inversión total: $${inversion.toLocaleString('es-MX')}`)
  }

  // ─── 3. ARBOLADA #14 — corregir A a $183,055 ────────────────────────────────
  const arbolada = await prisma.property.findFirst({ where: { nombre: { contains: 'arbolada', mode: 'insensitive' } } })
  {
    let ids = []; try { ids = JSON.parse(arbolada.investor_ids || '[]') } catch {}
    let amounts = {}; try { amounts = JSON.parse(arbolada.investor_amounts || '{}') } catch {}

    if (!ids.includes(invA.id)) ids.push(invA.id)
    amounts[invA.id] = 183055
    const inversion = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0)

    await prisma.property.update({
      where: { id: arbolada.id },
      data: { investor_ids: JSON.stringify(ids), investor_amounts: JSON.stringify(amounts), inversion }
    })
    console.log(`\n✓ ARBOLADA #14 — A corregido a $183,055`)
    console.log(`  Nueva inversión total: $${inversion.toLocaleString('es-MX')}`)
  }

  // ─── 4. Recalcular capital_invertido de A desde todas las propiedades ───────
  const allProps = await prisma.property.findMany()
  let totalInvertido = 0
  console.log('\nResumen de A por propiedad:')
  for (const p of allProps) {
    let a = {}; try { a = JSON.parse(p.investor_amounts || '{}') } catch {}
    const monto = Number(a[invA.id] || 0)
    if (monto > 0) {
      totalInvertido += monto
      console.log(`  ${p.nombre.padEnd(50)} $${monto.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`)
    }
  }
  console.log(`${'─'.repeat(65)}`)
  console.log(`  ${'TOTAL'.padEnd(50)} $${totalInvertido.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`)

  await prisma.investor.update({
    where: { id: invA.id },
    data: { capital_invertido: totalInvertido }
  })
  console.log(`\n✓ capital_invertido de A actualizado a $${totalInvertido.toLocaleString('es-MX')}`)
  console.log(`  capital_total (sin cambios): $${invA.capital_total.toLocaleString('es-MX')}`)
  console.log(`  Disponible: $${(invA.capital_total - totalInvertido).toLocaleString('es-MX')}`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
