/**
 * test-create-real-template.js
 * Simulates the actual HTTP post call or controller invocation when a SuperAdmin
 * creates a template via the web UI.
 */

require('dotenv').config();
const db = require('./db/knex');
const { crearFormulario } = require('./controllers/formController');

async function run() {
  console.log('🧪 Simulating template creation via crearFormulario controller...');
  
  // 1. Get SuperAdmin user
  const user = await db('users').where({ email: 'super@sistema.com' }).first();
  
  // 2. Prepare mock request and response
  const req = {
    body: {
      titulo: 'Nueva Plantilla Test ' + Date.now(),
      descripcion: 'Creado para verificar que empresaId sea sistema',
      categoria: 'Seguridad',
      campos: [
        { id: '1', tipo: 'texto_corto', label: '¿Funciona bien?' }
      ],
      esPlantilla: true
    },
    user: {
      id: user.id,
      _id: user.id,
      rol: user.rol,
      empresaId: user.empresa_id // This is 'SISTEMA_GLOBAL'
    }
  };

  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      console.log(`\n📬 Response received (Status ${this.statusCode}):`);
      console.log(JSON.stringify(data, null, 2));
    }
  };

  try {
    await crearFormulario(req, res);
    
    // 3. Query the database to verify the saved enterprise ID
    const saved = await db('formularios').where({ es_plantilla: true }).orderBy('id', 'desc').first();
    console.log('\n📊 Database Check for the latest template:');
    console.log(`   - Title: "${saved.titulo}"`);
    console.log(`   - empresa_id: "${saved.empresa_id}" (Must be "sistema")`);
    console.log(`   - es_plantilla: ${saved.es_plantilla}`);

    // Clean up
    await db('formularios').where({ id: saved.id }).del();
    console.log('\n🧹 Test template cleaned up.');

  } catch (error) {
    console.error('❌ Error during simulation:', error);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

run();
