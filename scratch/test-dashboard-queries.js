const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Empresa = require('../models-pg/Empresa');
const Pago = require('../models-pg/Pago');
const User = require('../models-pg/User');
const db = require('../db/knex');

async function testQueries() {
  try {
    console.log('--- TEST DE CONSULTAS POSTGRESQL PARA EL SUPERADMIN DASHBOARD ---');
    console.log('USE_POSTGRES:', process.env.USE_POSTGRES);
    
    // 1. Probar Empresa.getMetrics()
    console.log('\n1. Probando Empresa.getMetrics()...');
    const metrics = await Empresa.getMetrics();
    console.log('Métricas generales obtenidas con éxito:');
    console.log(JSON.stringify(metrics, null, 2));

    // 2. Probar Pago.getMRR()
    console.log('\n2. Probando Pago.getMRR()...');
    const mrr = await Pago.getMRR();
    console.log('MRR obtenido con éxito:');
    console.log(JSON.stringify(mrr, null, 2));

    // 3. Probar Pago.getARR()...
    console.log('\n3. Probando Pago.getARR()...');
    const arr = await Pago.getARR();
    console.log('ARR obtenido con éxito:');
    console.log(JSON.stringify(arr, null, 2));

    // 4. Probar Empresa.getAlmacenamientoGlobal()
    console.log('\n4. Probando Empresa.getAlmacenamientoGlobal()...');
    const storageGlobal = await Empresa.getAlmacenamientoGlobal();
    console.log('Almacenamiento global obtenido con éxito:');
    console.log(JSON.stringify(storageGlobal, null, 2));

    // 5. Probar total de usuarios activos
    console.log('\n5. Probando User.countActive()...');
    const totalUsuarios = await User.countActive();
    console.log('Total usuarios activos:', totalUsuarios);

    console.log('\n--- TODOS LOS TESTS PASARON EXITOSAMENTE ---');
  } catch (error) {
    console.error('\n❌ ERROR EJECUTANDO TEST DE CONSULTAS:', error);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

testQueries();
