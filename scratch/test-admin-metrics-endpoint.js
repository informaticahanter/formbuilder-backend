const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const adminController = require('../controllers/adminController');
const db = require('../db/knex');

async function testEndpoint() {
  try {
    console.log('--- TEST OFFLINE DEL ENDPOINT adminController.getMetrics ---');
    
    // Simular objetos req y res de Express
    const req = {
      user: { id: 1, rol: 'superadmin' }
    };
    
    const res = {
      statusCode: 200,
      status: function(code) {
        this.statusCode = code;
        return this;
      },
      json: function(data) {
        console.log('\n✅ Respuesta JSON del servidor exitosa (Status:', this.statusCode, '):');
        console.log(JSON.stringify(data, null, 2));
      }
    };
    
    await adminController.getMetrics(req, res);
    
  } catch (error) {
    console.error('\n❌ ERROR EJECUTANDO TEST DEL ENDPOINT:', error);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

testEndpoint();
