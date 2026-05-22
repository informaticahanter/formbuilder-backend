require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('../db/knex');
async function run() {
  const info = await db('pagos').columnInfo();
  console.log('Columns in pagos table:', info);
  process.exit(0);
}
run().catch(console.error);
