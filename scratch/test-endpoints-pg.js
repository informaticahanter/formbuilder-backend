/**
 * Script de prueba de la API de Respuestas en Postgres
 */
require('dotenv').config();
const knex = require('../db/knex');

async function runTest() {
  try {
    console.log('🔌 Conectando a Postgres...');
    
    // 1. Obtener un usuario y empresa
    const user = await knex('users').first();
    console.log('👤 Usuario de prueba:', user ? `${user.nombre} (email: ${user.email}, ID: ${user.id}, empresa: ${user.empresa_id})` : 'Ninguno');

    // 2. Obtener un formulario
    const form = await knex('formularios').first();
    console.log('📋 Formulario de prueba:', form ? `${form.titulo} (ID: ${form.id})` : 'Ninguno');

    if (!user || !form) {
      console.log('⚠️ Se necesita al menos un usuario y un formulario en la BD para probar.');
      return;
    }

    // 3. Crear una respuesta de prueba
    console.log('\n📥 Insertando respuesta de prueba...');
    const ResponseModel = require('../models-pg/Respuesta');
    
    const nuevaResp = await ResponseModel.create({
      formularioId: form.id,
      empresaId: user.empresa_id,
      usuarioId: user.id,
      datos: {
        'Nombre del Inspector': 'Inspector de Prueba',
        'Resultado': 'Satisfactorio',
        'Comentarios': 'Todo se ve bien en la prueba automatizada.'
      },
      archivos: [],
      fechaEnvio: new Date()
    });
    
    console.log('✅ Respuesta creada exitosamente:', nuevaResp);

    // 4. Probar listarRespuestas directamente del controlador
    console.log('\n🔍 Probando listarRespuestas...');
    const respuestaController = require('../controllers/respuestaController');
    
    // Mock req & res
    const req = {
      query: { formularioId: String(form.id) },
      user: {
        empresaId: user.empresa_id,
        rol: user.rol,
        id: user.id,
        _id: user.id
      }
    };
    
    let resJsonData = null;
    const res = {
      status: function(code) {
        console.log('  Response status code:', code);
        return this;
      },
      json: function(data) {
        resJsonData = data;
        return this;
      }
    };

    await respuestaController.listarRespuestas(req, res);
    console.log('✅ listarRespuestas ejecutado.');
    console.log('Result exito:', resJsonData?.exito);
    console.log('Result count:', resJsonData?.count);
    console.log('Result sample data:', JSON.stringify(resJsonData?.data?.[0], null, 2));

  } catch (err) {
    console.error('❌ Error en el test:', err);
  } finally {
    await knex.destroy();
    console.log('🔌 Conexión cerrada.');
  }
}

runTest();
