require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  // Crear o encontrar inversionista Tamivar
  let tamivar = await prisma.investor.findUnique({ where: { clave: 'TAM' } })
  if (!tamivar) {
    tamivar = await prisma.investor.create({
      data: {
        clave:             'TAM',
        nombre:            'Tamivar',
        capital_total:     0,
        capital_invertido: 0,
        color:             '#f59e0b',
      }
    })
    console.log('+ Inversionista Tamivar creado')
  } else {
    console.log('~ Inversionista Tamivar ya existe')
  }

  // Agregar Tamivar a Los Héroes con $94,545.30
  const prop = await prisma.property.findFirst({ where: { nombre: { contains: 'heroes', mode: 'insensitive' } } })

  let ids = []; try { ids = JSON.parse(prop.investor_ids) } catch {}
  let amounts = {}; try { amounts = JSON.parse(prop.investor_amounts || '{}') } catch {}

  if (!ids.includes(tamivar.id)) ids.push(tamivar.id)
  amounts[tamivar.id] = 94545.30

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      investor_ids:     JSON.stringify(ids),
      investor_amounts: JSON.stringify(amounts),
    }
  })

  console.log('✓', prop.nombre, '→ Tamivar agregado con $94,545.30')
}

main().catch(console.error).finally(() => prisma.$disconnect())
