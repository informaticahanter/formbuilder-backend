// scratch/test-perfil-empleado.js
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const knex = require('../db/knex');
const User = require('../models-pg/User');
const perfilController = require('../controllers/perfilController');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

// Helper to create mock request and response
function createMockRes() {
  let statusVal = 200;
  let jsonVal = null;
  const res = {
    status: function(code) {
      statusVal = code;
      return this;
    },
    json: function(data) {
      jsonVal = data;
      return this;
    },
    statusCode: () => statusVal,
    getData: () => jsonVal
  };
  return res;
}

async function run() {
  console.log('🚀 INICIANDO PRUEBA DE PERFIL PARA ROL EMPLEADO (MARIA)...');
  
  // 1. Obtener usuario Maria desde la BD
  const maria = await knex('users').where({ email: 'maria@demo-empresa.com' }).first();
  if (!maria) {
    console.error('❌ Usuario maria@demo-empresa.com no encontrado.');
    process.exit(1);
  }
  
  console.log(`👤 Usuario cargado: ID=${maria.id}, Rol=${maria.rol}, EmpresaID=${maria.empresa_id}`);
  
  // Guardar datos originales para restaurar después de la prueba
  const originalNombre = maria.nombre;
  const originalTelefono = maria.telefono;
  const originalMetadata = typeof maria.metadata === 'string' ? JSON.parse(maria.metadata) : (maria.metadata || {});
  const originalPassword = maria.password;
  const originalFotoUrl = maria.foto_url;
  
  console.log('💾 Datos originales respaldados con éxito.');
  
  try {
    // ----------------------------------------------------
    // PRUEBA 1: GET /api/usuarios/perfil
    // ----------------------------------------------------
    console.log('\n--- PRUEBA 1: Obtener Perfil (getPerfil) ---');
    const reqGet = {
      user: {
        id: maria.id,
        _id: maria.id,
        rol: maria.rol,
        empresa_id: maria.empresa_id,
        empresaId: maria.empresa_id
      }
    };
    const resGet = createMockRes();
    
    await perfilController.getPerfil(reqGet, resGet);
    
    console.log(`Status code: ${resGet.statusCode()}`);
    const getData = resGet.getData();
    console.log('Response data:', JSON.stringify(getData, null, 2));
    
    if (resGet.statusCode() !== 200 || !getData.exito) {
      throw new Error('PRUEBA 1 FALLIDA: Status no es 200 o exito es falso');
    }
    console.log('✅ PRUEBA 1 COMPLETADA CON ÉXITO');
    
    // ----------------------------------------------------
    // PRUEBA 2: PUT /api/usuarios/perfil (Actualizar datos)
    // ----------------------------------------------------
    console.log('\n--- PRUEBA 2: Actualizar Datos (updatePerfil) ---');
    const reqUpdate = {
      user: {
        id: maria.id,
        _id: maria.id,
        rol: maria.rol,
        empresa_id: maria.empresa_id,
        empresaId: maria.empresa_id
      },
      body: {
        perfil: {
          dni: 'DNI-MARIA-TEST-999',
          telefono: '+505 8888-9999'
        }
      }
    };
    const resUpdate = createMockRes();
    
    await perfilController.updatePerfil(reqUpdate, resUpdate);
    
    console.log(`Status code: ${resUpdate.statusCode()}`);
    const updateDataResponse = resUpdate.getData();
    console.log('Response data:', JSON.stringify(updateDataResponse, null, 2));
    
    if (resUpdate.statusCode() !== 200 || !updateDataResponse.exito) {
      throw new Error('PRUEBA 2 FALLIDA: Status no es 200 o exito es falso');
    }
    
    // Verificar en la BD directamente
    const mariaUpdated = await knex('users').where({ id: maria.id }).first();
    const metaUpdated = typeof mariaUpdated.metadata === 'string' ? JSON.parse(mariaUpdated.metadata) : (mariaUpdated.metadata || {});
    console.log('🔍 Verificación directa en BD PostgreSQL:');
    console.log(`   DNI Guardado: "${metaUpdated.dni}" (Esperado: "DNI-MARIA-TEST-999")`);
    console.log(`   Teléfono Guardado: "${mariaUpdated.telefono}" (Esperado: "+505 8888-9999")`);
    
    if (metaUpdated.dni !== 'DNI-MARIA-TEST-999' || mariaUpdated.telefono !== '+505 8888-9999') {
      throw new Error('PRUEBA 2 FALLIDA: Datos no persistieron correctamente en Postgres');
    }
    console.log('✅ PRUEBA 2 COMPLETADA CON ÉXITO');

    // ----------------------------------------------------
    // PRUEBA 3: POST /api/usuarios/perfil/foto (Subir foto)
    // ----------------------------------------------------
    console.log('\n--- PRUEBA 3: Subir Foto de Perfil (uploadFoto) ---');
    
    // Creamos una ruta simulada de archivo subido por Multer
    const mockFilePath = path.join(__dirname, '..', 'uploads', maria.empresa_id.toString(), maria.id.toString(), 'perfil', '123456789-test.png');
    // Asegurarse de que exista el directorio
    fs.mkdirSync(path.dirname(mockFilePath), { recursive: true });
    fs.writeFileSync(mockFilePath, 'fake image data');
    
    const reqFoto = {
      user: {
        id: maria.id,
        _id: maria.id,
        rol: maria.rol,
        empresa_id: maria.empresa_id,
        empresaId: maria.empresa_id
      },
      file: {
        path: mockFilePath,
        fieldname: 'fotoPerfil',
        originalname: 'perfil-maria.png',
        mimetype: 'image/png'
      }
    };
    const resFoto = createMockRes();
    
    await perfilController.uploadFoto(reqFoto, resFoto);
    
    console.log(`Status code: ${resFoto.statusCode()}`);
    const fotoResponse = resFoto.getData();
    console.log('Response data:', JSON.stringify(fotoResponse, null, 2));
    
    if (resFoto.statusCode() !== 200 || !fotoResponse.exito) {
      // Limpiar archivo simulado en caso de fallo
      if (fs.existsSync(mockFilePath)) fs.unlinkSync(mockFilePath);
      throw new Error('PRUEBA 3 FALLIDA: Status no es 200 o exito es falso');
    }
    
    // Verificar en la BD directamente
    const mariaFotoUpdated = await knex('users').where({ id: maria.id }).first();
    console.log(`   Ruta Guardada en BD: "${mariaFotoUpdated.foto_url}"`);
    console.log(`   Esperada relativa: "uploads/${maria.empresa_id}/${maria.id}/perfil/123456789-test.png"`);
    
    if (!mariaFotoUpdated.foto_url.includes('123456789-test.png')) {
      if (fs.existsSync(mockFilePath)) fs.unlinkSync(mockFilePath);
      throw new Error('PRUEBA 3 FALLIDA: Ruta de foto no persistió correctamente en Postgres');
    }
    
    // Limpiar archivo simulado
    if (fs.existsSync(mockFilePath)) fs.unlinkSync(mockFilePath);
    console.log('✅ PRUEBA 3 COMPLETADA CON ÉXITO');

    // ----------------------------------------------------
    // PRUEBA 4: PUT /api/usuarios/password (Cambiar contraseña)
    // ----------------------------------------------------
    console.log('\n--- PRUEBA 4: Cambiar Contraseña (changePassword) ---');
    
    // Para probarlo, necesitamos que tenga una contraseña conocida actual.
    // Vamos a hashear 'passwordActual123' temporalmente.
    const tempPassHash = bcrypt.hashSync('passwordActual123', 10);
    await knex('users').where({ id: maria.id }).update({ password: tempPassHash });
    console.log('🔧 Contraseña temporal seteada en BD para prueba.');
    
    // Intentar cambiarla a 'nuevaPass123'
    const reqPass = {
      user: {
        id: maria.id,
        _id: maria.id,
        rol: maria.rol,
        empresa_id: maria.empresa_id,
        empresaId: maria.empresa_id
      },
      body: {
        passwordActual: 'passwordActual123',
        passwordNuevo: 'nuevaPass123'
      }
    };
    const resPass = createMockRes();
    
    await perfilController.changePassword(reqPass, resPass);
    
    console.log(`Status code: ${resPass.statusCode()}`);
    const passResponse = resPass.getData();
    console.log('Response data:', JSON.stringify(passResponse, null, 2));
    
    if (resPass.statusCode() !== 200 || !passResponse.exito) {
      throw new Error('PRUEBA 4 FALLIDA: Status no es 200 o exito es falso');
    }
    
    // Verificar que la nueva contraseña funcione en bcrypt
    const mariaPassUpdated = await knex('users').where({ id: maria.id }).first();
    const esValidaNueva = bcrypt.compareSync('nuevaPass123', mariaPassUpdated.password);
    console.log(`   Bcrypt verificación nueva contraseña: ${esValidaNueva ? 'VALIDA (Éxito)' : 'INVALIDA (Fallo)'}`);
    
    if (!esValidaNueva) {
      throw new Error('PRUEBA 4 FALLIDA: Nueva contraseña no encriptada correctamente');
    }
    console.log('✅ PRUEBA 4 COMPLETADA CON ÉXITO');
    
  } catch (error) {
    console.error('\n❌ ERROR DURANTE LA PRUEBA:', error.message);
  } finally {
    // ----------------------------------------------------
    // RESTAURACIÓN: Devolver los datos a su estado original
    // ----------------------------------------------------
    console.log('\n🧹 RESTAURANDO DATOS ORIGINALES DE MARIA EN LA BD...');
    await knex('users').where({ id: maria.id }).update({
      nombre: originalNombre,
      telefono: originalTelefono,
      metadata: typeof originalMetadata === 'string' ? originalMetadata : JSON.stringify(originalMetadata),
      password: originalPassword,
      foto_url: originalFotoUrl
    });
    
    console.log('✅ Datos restaurados exitosamente.');
    await knex.destroy();
    console.log('🏁 Prueba finalizada.');
  }
}

run().catch(console.error);
