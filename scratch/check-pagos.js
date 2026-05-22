const db = require('../db/knex');

async function run() {
  try {
    console.log('--- PAGOS EN BD ---');
    const pagos = await db('pagos').select('*').orderBy('id', 'desc');
    console.log(`Total pagos: ${pagos.length}`);
    for (const p of pagos) {
      console.log(`- ID: ${p.id} | Empresa: "${p.empresa_id}" | Plan: "${p.plan_id}" | Monto: ${p.monto} | Status: "${p.status}" | Fecha: ${p.fecha_peticion}`);
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
