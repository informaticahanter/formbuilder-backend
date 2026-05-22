require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db/knex');
async function run() {
  const tableExists = await db.schema.hasTable('pagos');
  console.log('pagos table exists:', tableExists);
  if (tableExists) {
    const pagos = await db('pagos').select('*');
    console.log('Pagos:', pagos);
  }
  process.exit(0);
}
run().catch(console.error);
