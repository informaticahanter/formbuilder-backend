const db = require('../db/knex');

async function run() {
  try {
    const records = await db('formularios').select('id', 'titulo', 'empresa_id', 'es_plantilla', 'activo', 'creado_por', 'created_at');
    console.log(JSON.stringify(records, null, 2));
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
