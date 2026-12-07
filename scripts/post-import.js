/**
 * post-import.js
 * Se ejecuta automáticamente al terminar import-excel.js.
 * Aplica todas las correcciones que el Excel no cubre correctamente.
 */
require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

// ─── Propiedades de terceros (propietario externo) ───────────────────────────
// nombreContiene → clave del inversionista dueño
const PROPIETARIOS = [
  { nombreContiene: 'heroes',      clave: 'A' },
  { nombreContiene: 'capricornio', clave: 'A' },
  { nombreContiene: 'arbolada',    clave: 'A' },
]

// ─── Correcciones conocidas de investor_amounts por propiedad ─────────────────
// Clave del inversionista → monto en esa propiedad
// Si una propiedad no aparece aquí sus amounts ya están bien (no se tocan)
const CORRECTIONS = [
  { nombreContiene: 'supermanzana 101',  amounts: { F: 280000,    A: 467692      }, splitUtil: '60/40' },
  { nombreContiene: 'popolvuh',          amounts: { C: 180413.71, A: 199586.29   }, splitUtil: '60/40' },
  { nombreContiene: 'bosques',           amounts: { D: 375000,    F: 205000      }, splitUtil: '55/45' },
  { nombreContiene: 'bonampak.',         amounts: { C: 350000,    A: 635687      }, splitUtil: '60/40' }, // JDB #50
  { nombreContiene: 'heroes',            amounts: { A: 359916, F: 74933, TAM: 94545.30 }, inversion: 434849, splitUtil: '70/30', noCapital: ['TAM'] },
  { nombreContiene: 'retonro del carmen',amounts: { F: 205000,    A: 500000, M: 450000 }, splitUtil: '60/40', venta: null },
  { nombreContiene: 'capricornio',       amounts: { A: 152642                     }, splitUtil: '70/30' },
  { nombreContiene: 'haciendas',         amounts: { F: 170505,    A: 250000, G: 188443 }, splitUtil: '60/40' },
  { nombreContiene: 'arbolada',          amounts: { A: 183055                     }, splitUtil: '15/15' },
  { nombreContiene: 'bonampak #34',      amounts: { A: 450000,    AD: 250000      }, splitUtil: '60/40' },
  { nombreContiene: 'americas',          amounts: { I: 405000                     }, splitUtil: '60/40' },
  { nombreContiene: 'jardines del sur',  amounts: {}                               , splitUtil: '60/40' },
]

async function main() {
  console.log('\n── Post-import: aplicando correcciones ──────────────────────────')

  // Cargar todos los inversionistas para mapear clave → id
  const investors = await prisma.investor.findMany()
  const byId  = {}  // id → investor
  const byClave = {} // clave → id
  investors.forEach(i => { byClave[i.clave] = i.id; byId[i.id] = i })

  // ─── 1. Asegurar que Tamivar existe ─────────────────────────────────────────
  let tamivar = await prisma.investor.findUnique({ where: { clave: 'TAM' } })
  if (!tamivar) {
    tamivar = await prisma.investor.create({
      data: { clave: 'TAM', nombre: 'Tamivar', capital_total: 0, capital_invertido: 0, color: '#f59e0b' }
    })
    console.log('  + Tamivar creado')
  }
  byClave['TAM'] = tamivar.id
  byId[tamivar.id] = tamivar

  // ─── 2. Aplicar correcciones de investor_amounts ─────────────────────────────
  const allProps = await prisma.property.findMany()
  const noCapitalSet = new Set()  // "propId:invId" que no cuentan como capital invertido

  for (const corr of CORRECTIONS) {
    const prop = allProps.find(p => p.nombre.toLowerCase().includes(corr.nombreContiene.toLowerCase()))
    if (!prop) { console.log(`  ⚠ No encontrada: "${corr.nombreContiene}"`); continue }

    // Construir investor_ids e investor_amounts desde las claves
    const investor_ids = []
    const investor_amounts = {}
    for (const [clave, monto] of Object.entries(corr.amounts)) {
      const id = byClave[clave]
      if (!id) { console.log(`  ⚠ Inversionista "${clave}" no encontrado`); continue }
      if (monto > 0) investor_ids.push(id)
      investor_amounts[id] = monto
    }

    const inversionAuto = Object.values(investor_amounts).reduce((s, v) => s + (Number(v) || 0), 0)
    const inversion = corr.inversion !== undefined ? corr.inversion : inversionAuto

    const data = { investor_ids: JSON.stringify(investor_ids), investor_amounts: JSON.stringify(investor_amounts), inversion }
    if (corr.venta === null) data.venta = null
    if (corr.splitUtil)     data.split_util = corr.splitUtil

    // Registrar exclusiones de capital: set de "propId:invId"
    if (corr.noCapital) {
      for (const clave of corr.noCapital) {
        const invId = byClave[clave]
        if (invId) noCapitalSet.add(`${prop.id}:${invId}`)
      }
    }

    await prisma.property.update({ where: { id: prop.id }, data })
    console.log(`  ✓ ${prop.nombre.slice(0, 48).padEnd(48)} inversión=$${inversion.toLocaleString('es-MX')}`)
  }

  // ─── 2b. Aplicar propietarios externos ──────────────────────────────────────
  console.log('\n  Propietarios externos:')
  for (const entry of PROPIETARIOS) {
    const prop = allProps.find(p => p.nombre.toLowerCase().includes(entry.nombreContiene.toLowerCase()))
    if (!prop) { console.log(`  ⚠ No encontrada: "${entry.nombreContiene}"`); continue }
    const invId = byClave[entry.clave]
    if (!invId) { console.log(`  ⚠ Inversionista "${entry.clave}" no encontrado`); continue }
    await prisma.property.update({ where: { id: prop.id }, data: { propietario: invId } })
    console.log(`    ${prop.nombre.slice(0, 48).padEnd(48)} → propietario=${entry.clave}`)
  }

  // ─── 3. Recalcular capital_invertido de TODOS los inversionistas ─────────────
  // (el import lo resetea desde el Excel, aquí lo corregimos con los datos reales)
  const propsActualizadas = await prisma.property.findMany()
  const sumasPorInv = {}  // investorId → total invertido

  for (const p of propsActualizadas) {
    let amounts = {}; try { amounts = JSON.parse(p.investor_amounts || '{}') } catch {}
    for (const [id, monto] of Object.entries(amounts)) {
      if (noCapitalSet.has(`${p.id}:${id}`)) continue  // excluir utilidad que no es inversión real
      sumasPorInv[id] = (sumasPorInv[id] || 0) + (Number(monto) || 0)
    }
  }

  console.log('\n  Capital invertido recalculado:')
  for (const [id, total] of Object.entries(sumasPorInv)) {
    const inv = byId[id] || investors.find(i => i.id === id)
    if (!inv) continue

    // Si capital_total < capital_invertido (o es 0), el total comprometido ES lo que invirtió
    // → igualar capital_total para que el indicador de "sin capital" funcione correctamente
    const capitalTotal = inv.capital_total < total ? total : inv.capital_total

    await prisma.investor.update({ where: { id }, data: { capital_invertido: total, capital_total: capitalTotal } })

    const flag = capitalTotal === total ? ' ← sin capital disponible' : ''
    console.log(`    ${(inv.clave || '?').padEnd(6)} invertido=$${total.toLocaleString('es-MX', { minimumFractionDigits: 2 })}  total=$${capitalTotal.toLocaleString('es-MX')}${flag}`)
  }

  // ─── 4. Proceso especial de Retorno del Carmen ──────────────────────────────
  const carmen = propsActualizadas.find(p => p.nombre.toLowerCase().includes('retonro del carmen'))
  if (carmen && !carmen.proceso) {
    await prisma.property.update({
      where: { id: carmen.id },
      data: { proceso: 'Se enderezo la demanda en contra de Karla Degollado. Ya se realizó el primer acercamiento con la ocupante. No hubo mucha apertura.' }
    })
    console.log('\n  ✓ Proceso de Retorno del Carmen actualizado')
  }

  console.log('\n✅ Post-import completado\n')
}

module.exports = { runPostImport: main }

if (require.main === module) {
  main().catch(console.error).finally(() => prisma.$disconnect())
}
