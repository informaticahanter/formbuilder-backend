const db = require('../db/knex');

async function run() {
  try {
    const planes = await db('planes').select('*');
    console.log(JSON.stringify(planes, null, 2));
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await db.destroy();
  }
}

run();
