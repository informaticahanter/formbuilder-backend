require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db/knex');
async function run() {
  const empresa = await db('empresas').where({ id: 1 }).first();
  console.log('Empresa:', empresa);
  process.exit(0);
}
run().catch(console.error);
