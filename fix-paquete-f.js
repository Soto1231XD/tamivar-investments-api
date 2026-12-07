require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const invF = await prisma.investor.findUnique({ where: { clave: 'F' } })
  const prop = await prisma.property.findFirst({
    where: { nombre: { contains: 'haciendas', mode: 'insensitive' } }
  })
  if (!prop) { console.error('Paquete no encontrado'); return }
  console.log('Propiedad:', prop.nombre)

  let ids = []; try { ids = JSON.parse(prop.investor_ids || '[]') } catch {}
  let amounts = {}; try { amounts = JSON.parse(prop.investor_amounts || '{}') } catch {}

  if (!ids.includes(invF.id)) ids.push(invF.id)
  amounts[invF.id] = 170505

  // Recalcular inversion total
  const inversion = Object.values(amounts).reduce((s, v) => s + (Number(v) || 0), 0)

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      investor_ids:     JSON.stringify(ids),
      investor_amounts: JSON.stringify(amounts),
      inversion,
    }
  })
  console.log(`✓ F en Paquete actualizado a $170,505.00`)
  console.log(`  Inversión total de la propiedad: $${inversion.toLocaleString('es-MX')}`)

  // Calcular el total real invertido por F en todas las propiedades
  const allProps = await prisma.property.findMany()
  let totalInvertido = 0
  for (const p of allProps) {
    let a = {}; try { a = JSON.parse(p.investor_amounts || '{}') } catch {}
    if (a[invF.id]) totalInvertido += Number(a[invF.id])
  }

  await prisma.investor.update({
    where: { id: invF.id },
    data: { capital_total: totalInvertido, capital_invertido: totalInvertido }
  })

  console.log(`\n✓ Inversionista F actualizado:`)
  console.log(`  capital_total = capital_invertido = $${totalInvertido.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`)
  console.log(`  (suma real de todas sus propiedades)`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
