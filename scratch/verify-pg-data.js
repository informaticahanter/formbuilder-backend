const db = require('../db/knex');

async function run() {
  try {
    console.log('--- EMPRESAS ---');
    const empresas = await db('empresas').select('*');
    console.log(JSON.stringify(empresas, null, 2));

    console.log('\n--- USERS ---');
    const users = await db('users').select('id', 'empresa_id', 'email', 'rol', 'is_active');
    console.log(JSON.stringify(users, null, 2));

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
