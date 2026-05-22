const db = require('../db/knex');

async function run() {
  try {
    console.log('--- PLANES EN BD ---');
    const planes = await db('planes').select('*').orderBy('id', 'asc');
    console.log(`Total planes: ${planes.length}`);
    for (const p of planes) {
      console.log(`- ID: ${p.id} | Nombre: "${p.nombre}" | Slug: "${p.slug}" | Precio Mensual: ${p.precio_mensual}`);
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
