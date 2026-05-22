require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db/knex');
async function run() {
  const cols = await db.raw("SELECT column_name FROM information_schema.columns WHERE table_name='users' ORDER BY ordinal_position");
  console.log('Users columns:', cols.rows.map(r => r.column_name));
  const sample = await db('users').where({ id: 4 }).first();
  console.log('Sample user:', JSON.stringify(sample, null, 2));
  process.exit(0);
}
run().catch(console.error);
