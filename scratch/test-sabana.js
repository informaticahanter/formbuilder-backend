/**
 * Script de prueba de la API de Sábana de Reportes en Postgres
 */
require('dotenv').config();
const knex = require('../db/knex');

async function runTest() {
  try {
    console.log('🔌 Conectando a Postgres...');
    
    // 1. Obtener todas las empresas para ver sus IDs
    const todasLasEmpresas = await knex('empresas').select('id', 'empresa_id', 'nombre');
    console.log('🏢 Empresas en BD:');
    todasLasEmpresas.forEach(emp => {
      console.log(`  - ID: ${emp.id}, slug: ${emp.empresa_id}, nombre: ${emp.nombre}`);
    });

    const targetEmpresa = todasLasEmpresas.find(e => e.empresa_id === 'hanter-metals') || todasLasEmpresas[0];
    console.log(`🎯 Probando con empresa: ${targetEmpresa.nombre} (ID: ${targetEmpresa.id}, slug: ${targetEmpresa.empresa_id})`);

    // 2. Obtener un usuario de esa empresa para simular req.user
    const user = await knex('users').where({ empresa_id: targetEmpresa.empresa_id }).first();
    console.log('👤 Usuario simulado:', user ? `${user.nombre} (rol: ${user.rol}, empresa: ${user.empresa_id})` : 'Ninguno');

    if (!user) {
      console.log('⚠️ Se necesita al menos un usuario de esa empresa para simular el request.');
      return;
    }

    // 3. Probar getSabanaReporte directamente del controlador
    console.log('\n🔍 Probando getSabanaReporte...');
    const reportesController = require('../controllers/reportesController');
    
    // Mock req & res
    const req = {
      params: { empresaId: String(targetEmpresa.id) }, // Pasar el ID numérico (e.g. 14 o el ID alternativo)
      query: {},
      user: {
        empresa_id: user.empresa_id,
        empresaId: user.empresa_id,
        rol: user.rol,
        id: user.id,
        _id: user.id
      }
    };
    
    let resJsonData = null;
    let resStatusCode = null;
    const res = {
      status: function(code) {
        resStatusCode = code;
        return this;
      },
      json: function(data) {
        resJsonData = data;
        return this;
      }
    };

    await reportesController.getSabanaReporte(req, res);
    console.log('✅ getSabanaReporte ejecutado.');
    if (resStatusCode) {
      console.log('Response Status:', resStatusCode);
    }
    console.log('Result exito:', resJsonData?.exito);
    console.log('Result count:', resJsonData?.data?.length);
    console.log('Result sample data:', JSON.stringify(resJsonData?.data?.[0], null, 2));

  } catch (err) {
    console.error('❌ Error en el test:', err);
  } finally {
    await knex.destroy();
    console.log('🔌 Conexión cerrada.');
  }
}

runTest();
