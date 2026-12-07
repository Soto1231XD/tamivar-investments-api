/**
 * Script de importación del Excel a SQLite
 * Uso: node scripts/import-excel.js <ruta-del-excel>
 * Ejemplo: node scripts/import-excel.js "C:/Users/siste/Downloads/Copia de NUEVAS CUENTAS.xlsx"
 */

require('dotenv').config()
const XLSX = require('xlsx')
const { PrismaClient } = require('@prisma/client')
const path = require('path')
const { runPostImport } = require('./post-import')

const prisma = new PrismaClient()

// Hojas que NO son propiedades
const SKIP_SHEETS = ['CAPITAL']

// Mapa de nombre de hoja → datos extra (split_util, status)
const SHEET_META = {
  'SM 101':          { split_util: '60/40', status: 'proceso' },
  'Popolvuh':        { split_util: '60/40', status: 'proceso' },
  'BosquesSanMiguel':{ split_util: '60/40', status: 'proceso' },
  'JDB #50':         { split_util: '40/60', status: 'proceso' },
  'LosHeroes':       { split_util: '60/40', status: 'proceso' },
  'Rtno del Carmen': { split_util: '60/40', status: 'proceso' },
  'Capricornio':     { split_util: '60/40', status: 'proceso' },
  'Paquete3':        { split_util: '60/40', status: 'proceso' },
  'Copal 14':        { split_util: '60/40', status: 'proceso' },
  'JDB #34':         { split_util: '60/40', status: 'proceso' },
  'LasAmericas':     { split_util: '60/40', status: 'proceso' },
  'JDS4 C.1':        { split_util: '60/40', status: 'proceso' },
}

function detectCategoria(concepto, tienda) {
  const txt = ((concepto || '') + ' ' + (tienda || '')).toLowerCase()
  if (/bbva|banorte|compra|adquisic/.test(txt))              return 'compra'
  if (/abogado|juzgado|amparo|demanda|legal|actuario/.test(txt)) return 'legal'
  if (/notaria|escritura|catastro|predial|rpp|aviso/.test(txt))  return 'notaria'
  if (/albañil|pintor|plomero|herrero|carpintero|remodel|obra|cerrajero|mano de obra/.test(txt)) return 'remodelacion'
  return 'otros'
}

function parseMoney(str) {
  if (!str) return 0
  const clean = String(str).replace(/[$,\s]/g, '').replace('−', '-')
  const n = parseFloat(clean)
  return isNaN(n) ? 0 : Math.abs(n)
}

function parseDate(str) {
  if (!str) return null
  // Formato dd/mm/yyyy
  const m = String(str).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return new Date(`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`)
  const d = new Date(str)
  return isNaN(d.getTime()) ? null : d
}

function detectSplit(ws, maxRow) {
  // Busca en columna 7 (G) el patrón XX/XX
  for (let r = 3; r <= maxRow; r++) {
    const cell = ws[XLSX.utils.encode_cell({ r: r - 1, c: 6 })]
    const val = cell ? String(cell.v || cell.w || '') : ''
    if (/\d+\/\d+/.test(val)) return val.trim()
  }
  return null
}

function detectVenta(ws, maxRow) {
  for (let r = 3; r <= maxRow; r++) {
    const hdr = ws[XLSX.utils.encode_cell({ r: r - 1, c: 5 })]
    const hdrTxt = hdr ? String(hdr.v || hdr.w || '').toLowerCase() : ''
    if (hdrTxt.includes('venta')) {
      const val = ws[XLSX.utils.encode_cell({ r: r - 1, c: 6 })]
      if (val) return parseMoney(val.w || val.v)
    }
  }
  return null
}

async function importCapital(ws) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:J4')
  const headers = []
  for (let c = 1; c <= range.e.c; c++) {
    const cell = ws[XLSX.utils.encode_cell({ r: 0, c })]
    headers.push(cell ? String(cell.v || '') : '')
  }

  const investors = []
  for (let ci = 0; ci < headers.length; ci++) {
    const clave = headers[ci].trim()
    if (!clave) continue
    // Ignorar columnas de totales/sumas, no son inversionistas reales
    if (/^total/i.test(clave)) continue

    const capitalTotal     = parseMoney((ws[XLSX.utils.encode_cell({ r: 1, c: ci + 1 })] || {}).w)
    const capitalInvertido = parseMoney((ws[XLSX.utils.encode_cell({ r: 2, c: ci + 1 })] || {}).w)

    investors.push({ clave, capitalTotal, capitalInvertido })
  }

  console.log(`\nImportando ${investors.length} inversionistas...`)
  for (const inv of investors) {
    const existing = await prisma.investor.findUnique({ where: { clave: inv.clave } })
    if (existing) {
      await prisma.investor.update({
        where: { clave: inv.clave },
        data: { capital_total: inv.capitalTotal, capital_invertido: inv.capitalInvertido },
      })
      console.log(`  ✓ Actualizado: ${inv.clave}`)
    } else {
      await prisma.investor.create({
        data: {
          clave: inv.clave,
          nombre: `Inversionista ${inv.clave}`,
          capital_total: inv.capitalTotal,
          capital_invertido: inv.capitalInvertido,
        },
      })
      console.log(`  + Creado: ${inv.clave}`)
    }
  }
}

async function importProperty(sheetName, ws) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:H100')
  const maxRow = range.e.r + 1

  // Fila 1 = nombre de la propiedad
  const nameCell = ws[XLSX.utils.encode_cell({ r: 0, c: 0 })]
  const rawName = nameCell ? String(nameCell.v || nameCell.w || sheetName) : sheetName
  // Separar nombre y folio (formato: "Nombre   folio/año")
  const [nombre, ...rest] = rawName.split(/\s{2,}/)
  const folio = rest.join(' ').trim() || null

  const meta = SHEET_META[sheetName] || { split_util: '60/40', status: 'proceso' }
  const splitDetected = detectSplit(ws, maxRow)
  const split_util = splitDetected || meta.split_util
  const venta = detectVenta(ws, maxRow)

  // Primera fila de compra = row 3 (index 2), col 4 (D) es el monto
  const compraCel = ws[XLSX.utils.encode_cell({ r: 2, c: 3 })]
  const inversion = compraCel ? parseMoney(compraCel.w || compraCel.v) : null

  // Buscar o crear la propiedad
  let property = await prisma.property.findFirst({ where: { nombre: nombre.trim() } })
  if (property) {
    // Recalcular inversion desde investor_amounts (fuente de verdad)
    // Solo usar el valor del Excel si la propiedad aún no tiene investor_amounts configurado
    let inversionFinal = property.inversion
    let amountsObj = {}
    try { amountsObj = JSON.parse(property.investor_amounts || '{}') } catch {}
    const hasAmounts = Object.keys(amountsObj).length > 0
    if (hasAmounts) {
      inversionFinal = Object.values(amountsObj).reduce((s, v) => s + (Number(v) || 0), 0)
    } else if (inversion) {
      inversionFinal = inversion
    }

    property = await prisma.property.update({
      where: { id: property.id },
      data: { folio, split_util, venta: venta || property.venta, inversion: inversionFinal },
    })
    console.log(`  ~ Actualizada: ${nombre.trim()}`)
  } else {
    property = await prisma.property.create({
      data: { nombre: nombre.trim(), folio, status: meta.status, split_util, venta, inversion },
    })
    console.log(`  + Creada: ${nombre.trim()}`)
  }

  // Borrar gastos anteriores para reimportar limpio
  await prisma.expense.deleteMany({ where: { propiedad_id: property.id } })

  // Importar gastos — filas desde la 3 en adelante (index 2+)
  const expenses = []
  for (let r = 2; r <= range.e.r; r++) {
    const fechaCel = ws[XLSX.utils.encode_cell({ r, c: 0 })]
    const tiendaCel = ws[XLSX.utils.encode_cell({ r, c: 1 })]
    const conceptoCel = ws[XLSX.utils.encode_cell({ r, c: 2 })]
    const montoCel = ws[XLSX.utils.encode_cell({ r, c: 3 })]

    const concepto = conceptoCel ? String(conceptoCel.v || conceptoCel.w || '').trim() : ''
    const montoRaw = montoCel ? (montoCel.w || String(montoCel.v || '')) : ''
    const monto = parseMoney(montoRaw)

    // Saltar filas sin concepto ni monto, y filas de resumen (col 6+ tienen datos)
    if (!concepto && monto === 0) continue
    if (!concepto) continue

    const tienda = tiendaCel ? String(tiendaCel.v || tiendaCel.w || '').trim() || null : null
    const fecha = fechaCel ? parseDate(fechaCel.w || fechaCel.v) : null
    const categoria = detectCategoria(concepto, tienda)

    expenses.push({ propiedad_id: property.id, concepto, monto, fecha, tienda, categoria })
  }

  if (expenses.length > 0) {
    await prisma.expense.createMany({ data: expenses })
    console.log(`    → ${expenses.length} gastos importados`)
  }
}

async function main() {
  const excelPath = process.argv[2]
  if (!excelPath) {
    console.error('Uso: node scripts/import-excel.js <ruta-del-excel>')
    process.exit(1)
  }

  const resolvedPath = path.resolve(excelPath)
  console.log(`\nLeyendo Excel: ${resolvedPath}`)

  const wb = XLSX.readFile(resolvedPath)
  const sheets = wb.SheetNames

  console.log(`Hojas encontradas: ${sheets.join(', ')}`)

  // Importar inversionistas primero
  if (sheets.includes('CAPITAL')) {
    await importCapital(wb.Sheets['CAPITAL'])
  }

  // Importar propiedades
  console.log('\nImportando propiedades...')
  for (const name of sheets) {
    if (SKIP_SHEETS.includes(name)) continue
    try {
      await importProperty(name, wb.Sheets[name])
    } catch (err) {
      console.error(`  ✗ Error en hoja "${name}": ${err.message}`)
    }
  }

  console.log('\n✅ Importación completada')
  await prisma.$disconnect()

  // Aplicar correcciones automáticas post-import
  await runPostImport()
}

main().catch((e) => {
  console.error(e)
  prisma.$disconnect()
  process.exit(1)
})
