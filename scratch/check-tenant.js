const db = require('../db/knex');

async function run() {
  try {
    console.log('--- EMPRESA 14 ---');
    const empresa = await db('empresas').where({ id: 14 }).first();
    if (empresa) {
      console.log(JSON.stringify(empresa, null, 2));
    } else {
      console.log('Empresa 14 no encontrada');
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
