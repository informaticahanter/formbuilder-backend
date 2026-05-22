require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db/knex');
async function run() {
  const users = await db('users').select('id', 'email', 'rol', 'empresa_id');
  console.log('Registered Users:', users);
  process.exit(0);
}
run().catch(console.error);
