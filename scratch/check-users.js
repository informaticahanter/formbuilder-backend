const db = require('../db/knex');

async function run() {
  try {
    const users = await db('users').select('id', 'nombre', 'email', 'rol', 'empresa_id');
    console.log('USUARIOS:');
    console.log(JSON.stringify(users, null, 2));
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
