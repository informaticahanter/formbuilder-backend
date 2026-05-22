/**
 * fix-existing-templates.js
 * Updates all existing forms in PostgreSQL where es_plantilla = true to have empresa_id = 'sistema'.
 * This ensures they are properly retrieved and shown on the UI.
 * 
 * Usage: node fix-existing-templates.js
 */

require('dotenv').config();
const db = require('./db/knex');

async function run() {
  console.log('🔍 Fixing existing template enterprise IDs...');
  try {
    const affected = await db('formularios')
      .where({ es_plantilla: true })
      .update({ empresa_id: 'sistema' });

    console.log(`✅ Success! Updated ${affected} template(s) to use 'sistema' as enterprise_id.`);
  } catch (error) {
    console.error('❌ Error updating templates:', error);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

run();
