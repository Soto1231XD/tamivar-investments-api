import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import * as ExcelJS from 'exceljs'

// ── Helpers ──────────────────────────────────────────────────────────────────
function parseSplit(str: string): [number, number] {
  const m = (str || '').match(/(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)/)
  if (!m) return [50, 50]
  return [parseFloat(m[1]), parseFloat(m[2])]
}

function mxn(n: number) {
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
}

// ── Paleta de colores ─────────────────────────────────────────────────────────
const C = {
  azulOscuro:   'FF1A2E4A',   // cabeceras de sección
  azulMedio:    'FF243B55',   // sub-cabeceras
  azulClaro:    'FFD6E4F0',   // filas alternas
  verde:        'FF1A4731',   // utilidades positivas
  verdeTexto:   'FF4ADE80',
  acento:       'FF6C63FF',   // accent del sistema
  acentoClaro:  'FFEDE9FF',
  blanco:       'FFFFFFFF',
  grisClaro:    'FFF5F5F5',
  grisBorde:    'FFCCCCCC',
  texto:        'FF1A1A2E',
  muted:        'FF666680',
}

// ── Aplicar estilo a una celda ────────────────────────────────────────────────
function style(
  cell: ExcelJS.Cell,
  opts: {
    bold?: boolean; size?: number; color?: string; bg?: string
    align?: ExcelJS.Alignment['horizontal']; valign?: ExcelJS.Alignment['vertical']
    border?: boolean; borderColor?: string; italic?: boolean; wrap?: boolean
    numFmt?: string
  }
) {
  if (opts.bold !== undefined || opts.size || opts.color || opts.italic) {
    cell.font = {
      bold:   opts.bold   ?? false,
      size:   opts.size   ?? 10,
      color:  opts.color  ? { argb: opts.color } : undefined,
      italic: opts.italic ?? false,
      name:  'Calibri',
    }
  }
  if (opts.bg) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: opts.bg } }
  }
  if (opts.align || opts.valign || opts.wrap) {
    cell.alignment = {
      horizontal: opts.align  ?? 'left',
      vertical:   opts.valign ?? 'middle',
      wrapText:   opts.wrap   ?? false,
    }
  }
  if (opts.border) {
    const bc = opts.borderColor ?? C.grisBorde
    const s: ExcelJS.BorderStyle = 'thin'
    cell.border = {
      top:    { style: s, color: { argb: bc } },
      left:   { style: s, color: { argb: bc } },
      bottom: { style: s, color: { argb: bc } },
      right:  { style: s, color: { argb: bc } },
    }
  }
  if (opts.numFmt) cell.numFmt = opts.numFmt
}

// ── Fila de cabecera de sección ───────────────────────────────────────────────
function sectionHeader(
  ws: ExcelJS.Worksheet,
  row: number, startCol: number, endCol: number,
  text: string
) {
  const cell = ws.getCell(row, startCol)
  cell.value = text
  style(cell, { bold: true, size: 11, color: C.blanco, bg: C.azulOscuro, align: 'left', border: true, borderColor: C.azulOscuro })
  // Rellenar celdas del mismo fondo hasta endCol
  for (let c = startCol + 1; c <= endCol; c++) {
    const fc = ws.getCell(row, c)
    style(fc, { bg: C.azulOscuro, border: true, borderColor: C.azulOscuro })
  }
  ws.mergeCells(row, startCol, row, endCol)
}

// ── Fila de sub-cabecera de tabla ─────────────────────────────────────────────
function tableHeader(ws: ExcelJS.Worksheet, row: number, cols: { col: number; text: string; align?: ExcelJS.Alignment['horizontal'] }[]) {
  for (const h of cols) {
    const cell = ws.getCell(row, h.col)
    cell.value = h.text
    style(cell, { bold: true, size: 9, color: C.blanco, bg: C.azulMedio, align: h.align ?? 'left', border: true, borderColor: C.azulMedio })
  }
}

// ── Fila de datos ─────────────────────────────────────────────────────────────
function dataRow(
  ws: ExcelJS.Worksheet, row: number,
  cells: { col: number; value: any; align?: ExcelJS.Alignment['horizontal']; numFmt?: string; bold?: boolean; color?: string }[],
  shade: boolean
) {
  const bg = shade ? C.azulClaro : C.blanco
  for (const c of cells) {
    const cell = ws.getCell(row, c.col)
    cell.value = c.value
    style(cell, {
      bg, border: true, borderColor: C.grisBorde,
      align: c.align ?? 'left', size: 9,
      bold: c.bold, color: c.color,
      numFmt: c.numFmt, wrap: false,
    })
  }
}

// ── Celda KPI (valor grande) ──────────────────────────────────────────────────
function kpiCell(ws: ExcelJS.Worksheet, row: number, col: number, label: string, value: string, valueColor?: string) {
  const lc = ws.getCell(row, col)
  lc.value = label
  style(lc, { size: 9, color: C.muted, bg: C.grisClaro, border: true, borderColor: C.grisBorde })

  const vc = ws.getCell(row + 1, col)
  vc.value = value
  style(vc, { bold: true, size: 12, color: valueColor ?? C.texto, bg: C.grisClaro, border: true, borderColor: C.grisBorde })
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  async generateSaleReport(propertyId: string): Promise<Buffer> {
    // ── Cargar datos ──────────────────────────────────────────────────────────
    const property = await this.prisma.property.findUnique({
      where: { id: propertyId },
      include: { gastos: { orderBy: [{ fecha: { sort: 'asc', nulls: 'last' } }] } },
    })
    if (!property) throw new NotFoundException('Propiedad no encontrada')

    const allInvestors = await this.prisma.investor.findMany()
    const byId: Record<string, any> = {}
    allInvestors.forEach(i => { byId[i.id] = i })

    let investorIds: string[] = []
    let investorAmounts: Record<string, number> = {}
    try { investorIds    = JSON.parse(property.investor_ids    || '[]') } catch {}
    try { investorAmounts = JSON.parse(property.investor_amounts || '{}') } catch {}

    const costoTotal  = property.gastos.reduce((s, g) => s + (g.monto || 0), 0)
    const venta       = property.venta || 0
    const utilidad    = venta - costoTotal
    const [invPct, tamPct] = parseSplit(property.split_util)
    const utilInv     = utilidad * invPct / 100
    const utilTam     = utilidad * tamPct / 100
    const totalInv    = property.inversion || Object.values(investorAmounts).reduce((s, v) => s + (Number(v) || 0), 0)

    // Duración en meses
    const fechas = property.gastos.filter(g => g.fecha).map(g => new Date(g.fecha!).getTime())
    const months = fechas.length >= 2
      ? Math.max(1, Math.round((Math.max(...fechas) - Math.min(...fechas)) / (1000 * 60 * 60 * 24 * 30)))
      : null

    // Por inversionista
    const perInv = investorIds.map(id => {
      const inv      = byId[id]
      const amount   = Number(investorAmounts[id] || 0)
      const pct      = totalInv > 0 ? (amount / totalInv) * 100 : 0
      const profit   = utilInv * pct / 100
      return { nombre: inv ? `${inv.clave} — ${inv.nombre}` : id, pct, amount, profit, total: amount + profit }
    })

    // ── Crear libro ───────────────────────────────────────────────────────────
    const wb  = new ExcelJS.Workbook()
    wb.creator   = 'Tamivar Inversiones'
    wb.created   = new Date()
    const ws = wb.addWorksheet('Distribución', {
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1 },
      properties: { defaultRowHeight: 18 },
    })

    // ── Anchos de columna ─────────────────────────────────────────────────────
    // Izq: A(fecha) B(proveedor) C(concepto) D(monto) | Sep: E | Der: F G H I J
    ws.columns = [
      { key: 'A', width: 13  },   // Fecha
      { key: 'B', width: 22  },   // Proveedor
      { key: 'C', width: 38  },   // Concepto
      { key: 'D', width: 14  },   // Monto gasto
      { key: 'E', width: 2   },   // Separador
      { key: 'F', width: 26  },   // Inversionista / Label
      { key: 'G', width: 15  },   // % Part.
      { key: 'H', width: 17  },   // Inversión / Costo
      { key: 'I', width: 17  },   // Utilidad / Venta
      { key: 'J', width: 17  },   // Total / Util bruta
    ]

    // ── ENCABEZADO DE PROPIEDAD (fila 1–2) ────────────────────────────────────
    ws.mergeCells('A1:J1')
    const titleCell = ws.getCell('A1')
    titleCell.value = property.nombre.toUpperCase()
    style(titleCell, { bold: true, size: 14, color: C.blanco, bg: C.acento, align: 'left', border: true, borderColor: C.acento })
    ws.getRow(1).height = 26

    ws.mergeCells('A2:D2')
    const folioCell = ws.getCell('A2')
    folioCell.value = property.folio ? `Folio: ${property.folio}` : ''
    style(folioCell, { size: 9, color: C.muted, italic: true, bg: C.acentoClaro, border: true, borderColor: C.grisBorde })

    // Distribucion header en derecha fila 2 (info extra)
    ws.mergeCells('F2:J2')
    const fechaCell = ws.getCell('F2')
    fechaCell.value = `Reporte generado: ${new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' })}`
    style(fechaCell, { size: 9, color: C.muted, italic: true, bg: C.acentoClaro, align: 'right', border: true, borderColor: C.grisBorde })
    ws.getRow(2).height = 16

    // ── SECCIÓN IZQUIERDA: DETALLE DE GASTOS (empieza fila 4) ─────────────────
    let lr = 4   // left row
    sectionHeader(ws, lr, 1, 4, `  DETALLE DE GASTOS  (${property.gastos.length} registros)`)
    ws.getRow(lr).height = 20
    lr++

    tableHeader(ws, lr, [
      { col: 1, text: 'Fecha',             align: 'center' },
      { col: 2, text: 'Proveedor / Destino' },
      { col: 3, text: 'Concepto' },
      { col: 4, text: 'Monto',             align: 'right'  },
    ])
    ws.getRow(lr).height = 16
    lr++

    for (let i = 0; i < property.gastos.length; i++) {
      const g = property.gastos[i]
      const shade = i % 2 === 0
      dataRow(ws, lr, [
        { col: 1, value: g.fecha ? new Date(g.fecha).toLocaleDateString('es-MX') : '', align: 'center' },
        { col: 2, value: g.tienda || g.categoria || '' },
        { col: 3, value: g.concepto, wrap: true } as any,
        { col: 4, value: g.monto || 0, align: 'right', numFmt: '"$"#,##0.00' },
      ], shade)
      lr++
    }

    // Fila de total de gastos
    const totalRow = ws.getRow(lr)
    totalRow.height = 18
    const tc1 = ws.getCell(lr, 3)
    tc1.value = 'TOTAL GASTOS'
    style(tc1, { bold: true, size: 10, color: C.blanco, bg: C.azulOscuro, align: 'right', border: true, borderColor: C.azulOscuro })
    ws.mergeCells(lr, 1, lr, 3)
    const tc2 = ws.getCell(lr, 4)
    tc2.value = costoTotal
    style(tc2, { bold: true, size: 11, color: C.blanco, bg: C.azulOscuro, align: 'right', border: true, borderColor: C.azulOscuro, numFmt: '"$"#,##0.00' })

    // ── SECCIÓN DERECHA: DISTRIBUCIÓN (empieza fila 4) ────────────────────────
    let rr = 4   // right row
    sectionHeader(ws, rr, 6, 10, '  DISTRIBUCIÓN DE UTILIDADES')
    ws.getRow(rr).height = 20
    rr++

    // KPIs: Costo | Venta | Utilidad bruta
    tableHeader(ws, rr, [
      { col: 6, text: 'Costo Total (gastos)', align: 'center' },
      { col: 7, text: '', align: 'center' },
      { col: 8, text: 'Precio de Venta',      align: 'center' },
      { col: 9, text: '', align: 'center' },
      { col: 10, text: 'Utilidad Bruta',       align: 'center' },
    ])
    ws.mergeCells(rr, 6, rr, 7)
    ws.mergeCells(rr, 8, rr, 9)
    ws.getRow(rr).height = 16
    rr++

    dataRow(ws, rr, [
      { col: 6,  value: costoTotal, align: 'center', numFmt: '"$"#,##0.00', bold: true },
      { col: 7,  value: '',        align: 'center' },
      { col: 8,  value: venta,     align: 'center', numFmt: '"$"#,##0.00', bold: true },
      { col: 9,  value: '',        align: 'center' },
      { col: 10, value: utilidad,  align: 'center', numFmt: '"$"#,##0.00', bold: true,
        color: utilidad >= 0 ? C.verdeTexto : 'FFEF4444' },
    ], false)
    ws.mergeCells(rr, 6, rr, 7)
    ws.mergeCells(rr, 8, rr, 9)
    ws.getRow(rr).height = 18
    rr++

    // Split
    rr++
    tableHeader(ws, rr, [
      { col: 6,  text: `${invPct}% Inversionistas`, align: 'center' },
      { col: 7,  text: '',                          align: 'center' },
      { col: 8,  text: '',                          align: 'center' },
      { col: 9,  text: `${tamPct}% Tamivar / Inmobiliaria`, align: 'center' },
      { col: 10, text: '',                          align: 'center' },
    ])
    ws.mergeCells(rr, 6, rr, 8)
    ws.mergeCells(rr, 9, rr, 10)
    ws.getRow(rr).height = 16
    rr++

    dataRow(ws, rr, [
      { col: 6,  value: utilInv, align: 'center', numFmt: '"$"#,##0.00', bold: true, color: C.verdeTexto },
      { col: 7,  value: '',     align: 'center' },
      { col: 8,  value: '',     align: 'center' },
      { col: 9,  value: utilTam, align: 'center', numFmt: '"$"#,##0.00', bold: true },
      { col: 10, value: '',     align: 'center' },
    ], false)
    ws.mergeCells(rr, 6, rr, 8)
    ws.mergeCells(rr, 9, rr, 10)
    ws.getRow(rr).height = 18
    rr++


    // Tabla por inversionista
    rr++
    sectionHeader(ws, rr, 6, 10, '  POR INVERSIONISTA')
    ws.getRow(rr).height = 18
    rr++

    tableHeader(ws, rr, [
      { col: 6,  text: 'Inversionista' },
      { col: 7,  text: '% Part.',      align: 'center' },
      { col: 8,  text: 'Inversión',    align: 'right'  },
      { col: 9,  text: 'Utilidad',     align: 'right'  },
      { col: 10, text: 'Total a recibir', align: 'right' },
    ])
    ws.getRow(rr).height = 16
    rr++

    for (let i = 0; i < perInv.length; i++) {
      const inv = perInv[i]
      const shade = i % 2 === 0
      dataRow(ws, rr, [
        { col: 6,  value: inv.nombre,  bold: true },
        { col: 7,  value: inv.pct / 100, align: 'center', numFmt: '0.00%' },
        { col: 8,  value: inv.amount,  align: 'right', numFmt: '"$"#,##0.00' },
        { col: 9,  value: inv.profit,  align: 'right', numFmt: '"$"#,##0.00',
          color: inv.profit >= 0 ? C.verdeTexto : 'FFEF4444' },
        { col: 10, value: inv.total,   align: 'right', numFmt: '"$"#,##0.00', bold: true },
      ], shade)
      ws.getRow(rr).height = 16
      rr++
    }

    // Fila resumen total derecho
    const sumRow = ws.getRow(rr)
    sumRow.height = 18
    ;[6,7,8,9,10].forEach(c => {
      const cell = ws.getCell(rr, c)
      style(cell, { bg: C.azulOscuro, border: true, borderColor: C.azulOscuro })
    })
    const totLabel = ws.getCell(rr, 6)
    totLabel.value = 'TOTAL'
    style(totLabel, { bold: true, size: 10, color: C.blanco, bg: C.azulOscuro, border: true, borderColor: C.azulOscuro })
    const totInv = ws.getCell(rr, 8)
    totInv.value = totalInv
    style(totInv, { bold: true, size: 10, color: C.blanco, bg: C.azulOscuro, align: 'right', border: true, borderColor: C.azulOscuro, numFmt: '"$"#,##0.00' })
    const totUtil = ws.getCell(rr, 9)
    totUtil.value = utilInv
    style(totUtil, { bold: true, size: 10, color: C.blanco, bg: C.azulOscuro, align: 'right', border: true, borderColor: C.azulOscuro, numFmt: '"$"#,##0.00' })
    const totTotal = ws.getCell(rr, 10)
    totTotal.value = totalInv + utilInv
    style(totTotal, { bold: true, size: 10, color: C.blanco, bg: C.azulOscuro, align: 'right', border: true, borderColor: C.azulOscuro, numFmt: '"$"#,##0.00' })

    // ── Generar buffer ────────────────────────────────────────────────────────
    const buf = await wb.xlsx.writeBuffer()
    return Buffer.from(buf)
  }
}
