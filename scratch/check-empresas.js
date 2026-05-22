require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db/knex');
async function run() {
  const cols = await db.raw("SELECT column_name FROM information_schema.columns WHERE table_name='empresas' ORDER BY ordinal_position");
  console.log('Empresas columns:', cols.rows.map(r => r.column_name));
  const sample = await db('empresas').first();
  console.log('Sample empresa:', JSON.stringify(sample, null, 2));
  process.exit(0);
}
run().catch(console.error);
