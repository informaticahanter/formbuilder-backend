/**
 * test-fetch-templates.js
 * Simulates fetching templates from the database and the API logic.
 */

require('dotenv').config();
const db = require('./db/knex');

async function run() {
  console.log('🔍 Testing template fetching logic...');
  try {
    const filters = {
      es_plantilla: true,
      empresa_id: 'sistema'
    };
    
    const query = db('formularios').where(filters);
    const results = await query;
    
    console.log(`\n📚 Found ${results.length} templates in PostgreSQL:`);
    results.forEach(r => {
      console.log(`   - ID: ${r.id} | Title: "${r.titulo}" | Categoria: "${r.categoria}" | Active: ${r.activo} | Empresa: "${r.empresa_id}"`);
    });

  } catch (error) {
    console.error('❌ Error testing fetch:', error);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

run();
