require('dotenv').config();
const path = require('path');
const fs = require('fs');
const knex = require('../db/knex');
const Formulario = require('../models-pg/Formulario');
const Respuesta = require('../models-pg/Respuesta');
const respuestaController = require('../controllers/respuestaController');

async function testSubmit() {
  console.log('🚀 Iniciando prueba de envío para Formulario 78...');
  
  // 1. Obtener Formulario 78
  const form = await Formulario.findById(78);
  if (!form) {
    console.error('❌ Formulario 78 no encontrado en la base de datos.');
    process.exit(1);
  }
  
  console.log(`📋 Formulario encontrado: "${form.titulo}" (Empresa: ${form.empresa_id})`);
  
  // 2. Definir IDs y valores de los campos
  const fotoId = '1779467394918';
  const videoId = '1779467395357';
  const adjuntoId = '1779467396126';
  const gpsId = '1779467396676';
  
  // 3. Crear archivos temporales en el sistema de archivos
  const tempFotoPath = path.join(__dirname, 'temp_foto_test.jpg');
  const tempVideoPath = path.join(__dirname, 'temp_video_test.mp4');
  const tempAdjuntoPath = path.join(__dirname, 'temp_doc_test.pdf');
  
  fs.writeFileSync(tempFotoPath, 'dummy photo content');
  fs.writeFileSync(tempVideoPath, 'dummy video content');
  fs.writeFileSync(tempAdjuntoPath, 'dummy document content');
  
  // 4. Construir el objeto de respuestas tal como lo enviará el frontend con las modificaciones
  // datosFinales tendrá IDs únicos como claves
  const datosFinales = {
    [fotoId]: '', // Vacío porque tiene archivo asociado
    [videoId]: '', // Vacío porque tiene archivo asociado
    [adjuntoId]: '', // Vacío porque tiene archivo asociado
    [gpsId]: '12.154673091398461, -86.28741820028648' // GPS coordinates
  };

  // Mock Request y Response
  const req = {
    body: {
      empresaId: form.empresa_id,
      formularioId: '78',
      datos: JSON.stringify(datosFinales)
    },
    user: {
      id: 27,
      _id: 27,
      rol: 'empleado',
      empresaId: form.empresa_id
    },
    files: [
      {
        fieldname: fotoId,
        originalname: 'captura_foto.jpg',
        mimetype: 'image/jpeg',
        size: 100,
        path: tempFotoPath
      },
      {
        fieldname: videoId,
        originalname: 'captura_video.mp4',
        mimetype: 'video/mp4',
        size: 200,
        path: tempVideoPath
      },
      {
        fieldname: adjuntoId,
        originalname: 'documento_adjunto.pdf',
        mimetype: 'application/pdf',
        size: 300,
        path: tempAdjuntoPath
      }
    ]
  };

  let responseStatus = 200;
  let responseData = null;

  const res = {
    status: function(code) {
      responseStatus = code;
      return this;
    },
    json: function(data) {
      responseData = data;
      return this;
    }
  };

  try {
    // 5. Ejecutar crearRespuesta
    console.log('📥 Ejecutando controlador crearRespuesta...');
    await respuestaController.crearRespuesta(req, res);
    
    console.log(`\n📬 Respuesta del Servidor (Status ${responseStatus}):`);
    console.log(JSON.stringify(responseData, null, 2));

    if (responseStatus !== 201 || !responseData.exito) {
      throw new Error(`Fallo en el controlador: ${JSON.stringify(responseData)}`);
    }

    // 6. Consultar Base de Datos para verificar cómo se guardó
    const respuestaId = responseData.data._id;
    console.log(`\n🔍 Consultando la base de datos para la respuesta ID: ${respuestaId}...`);
    
    const dbRow = await knex('respuestas').where('id', respuestaId).first();
    
    console.log('\n--- REGISTRO EN LA BASE DE DATOS (POSTGRESQL) ---');
    console.log('ID:', dbRow.id);
    console.log('Formulario ID:', dbRow.formulario_id);
    console.log('Empresa ID:', dbRow.empresa_id);
    console.log('Usuario ID:', dbRow.usuario_id);
    console.log('Fecha Envío:', dbRow.fecha_envio);
    
    console.log('\nDatos JSON (datos):');
    const datosGuardados = typeof dbRow.datos === 'string' ? JSON.parse(dbRow.datos) : dbRow.datos;
    console.log(JSON.stringify(datosGuardados, null, 2));
    
    console.log('\nArchivos JSON (archivos):');
    const archivosGuardados = typeof dbRow.archivos === 'string' ? JSON.parse(dbRow.archivos) : dbRow.archivos;
    console.log(JSON.stringify(archivosGuardados, null, 2));

    // 7. Limpieza
    console.log('\n🧹 Limpiando datos de prueba...');
    
    // Eliminar fila de la BD
    await knex('respuestas').where('id', respuestaId).del();
    console.log('✅ Fila de prueba eliminada de la base de datos.');
    
    // Eliminar archivos físicos guardados
    if (archivosGuardados && archivosGuardados.length > 0) {
      archivosGuardados.forEach(fileObj => {
        const fullSavedPath = path.join(__dirname, '..', fileObj.path);
        if (fs.existsSync(fullSavedPath)) {
          fs.unlinkSync(fullSavedPath);
          console.log(`🗑️ Archivo físico eliminado: ${fileObj.path}`);
        }
      });
    }

  } catch (error) {
    console.error('❌ Error durante la prueba:', error);
    // Limpieza en caso de error
    if (fs.existsSync(tempFotoPath)) fs.unlinkSync(tempFotoPath);
    if (fs.existsSync(tempVideoPath)) fs.unlinkSync(tempVideoPath);
    if (fs.existsSync(tempAdjuntoPath)) fs.unlinkSync(tempAdjuntoPath);
  } finally {
    await knex.destroy();
    console.log('\n🏁 Prueba finalizada.');
  }
}

testSubmit();
