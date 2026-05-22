/**
 * scratch/verify_form_id_sync.js
 * Prueba el controlador formController para asegurar que la creación y actualización
 * de formularios genere y sincronice correctamente ambos campos 'id' y '_id' en el backend.
 */

const { crearFormulario, actualizarFormulario } = require('../controllers/formController');

// Mock Knex y Modelos
const db = require('../db/knex');
const Formulario = require('../models-pg/Formulario');

async function testControllerDirectly() {
  // Obtener un usuario real de la base de datos para evitar violación de llave foránea
  const realUser = await db('users').where({ email: 'super@sistema.com' }).first() || await db('users').first();
  if (!realUser) {
    console.error('❌ No se encontró ningún usuario en la tabla "users" para ejecutar la prueba.');
    process.exit(1);
  }

  const mockUser = {
    id: realUser.id,
    _id: realUser.id,
    email: realUser.email,
    rol: realUser.rol,
    empresaId: realUser.empresa_id || 'sistema'
  };

  const reqCrear = {
    body: {
      titulo: 'Formulario de Test de IDs',
      descripcion: 'Prueba de sincronización',
      campos: [
        { label: 'Pregunta 1', tipo: 'texto_corto' }, // Sin id ni _id
        { id: 'custom_id_2', label: 'Pregunta 2', tipo: 'numero' }, // Solo id
        { _id: 'custom_id_3', label: 'Pregunta 3', tipo: 'email' } // Solo _id
      ],
      esPlantilla: true,
      categoria: 'Seguridad'
    },
    user: mockUser,
    empresa: null
  };

  let resDataCrear = null;
  const resCrear = {
    status: function(code) {
      this.statusCode = code;
      return this;
    },
    json: function(data) {
      resDataCrear = data;
      return this;
    }
  };

  console.log('1️⃣ Ejecutando crearFormulario...');
  await crearFormulario(reqCrear, resCrear);

  if (resCrear.statusCode && resCrear.statusCode !== 201) {
    console.error('❌ Error al crear formulario:', resDataCrear);
    process.exit(1);
  }

  const formCreado = resDataCrear.data;
  console.log('   ✅ Formulario creado con éxito ID:', formCreado.id);
  
  // Validar campos creados
  const camposCreados = formCreado.campos;
  console.log('   📋 Validando campos creados:');
  camposCreados.forEach((c, i) => {
    console.log(`     Campo #${i + 1}: label="${c.label}" id="${c.id}" _id="${c._id}"`);
    if (!c.id || !c._id || c.id !== c._id) {
      console.error('     ❌ ERROR: Los IDs no están sincronizados o faltan!');
      process.exit(1);
    }
  });
  console.log('   ✅ Todos los campos tienen id y _id sincronizados correctamente.');

  // Mock Request y Response para actualizarFormulario
  const reqActualizar = {
    params: { id: formCreado.id },
    body: {
      titulo: 'Formulario de Test de IDs - Editado',
      campos: [
        ...camposCreados,
        { label: 'Pregunta Nueva en Edición', tipo: 'foto' } // Nueva pregunta sin ID
      ]
    },
    user: mockUser
  };

  let resDataActualizar = null;
  const resActualizar = {
    status: function(code) {
      this.statusCode = code;
      return this;
    },
    json: function(data) {
      resDataActualizar = data;
      return this;
    }
  };

  console.log('\n2️⃣ Ejecutando actualizarFormulario...');
  await actualizarFormulario(reqActualizar, resActualizar);

  if (resActualizar.statusCode && resActualizar.statusCode !== 200) {
    console.error('❌ Error al actualizar formulario:', resDataActualizar);
    process.exit(1);
  }

  const formActualizado = resDataActualizar.data;
  console.log('   ✅ Formulario actualizado con éxito ID:', formActualizado.id);

  // Validar campos actualizados
  const camposActualizados = formActualizado.campos;
  console.log('   📋 Validando campos actualizados:');
  camposActualizados.forEach((c, i) => {
    console.log(`     Campo #${i + 1}: label="${c.label}" id="${c.id}" _id="${c._id}"`);
    if (!c.id || !c._id || c.id !== c._id) {
      console.error('     ❌ ERROR: Los IDs no están sincronizados o faltan!');
      process.exit(1);
    }
  });
  console.log('   ✅ Todos los campos tienen id y _id sincronizados correctamente tras actualización.');

  // Limpieza del registro de prueba
  console.log('\n🧹 Limpiando registros de prueba...');
  await db('formularios').where({ id: formCreado.id }).del();
  console.log('   ✅ Limpieza completada.');

  console.log('\n🎉 ¡PRUEBA CONTROLLER COMPLETADA EXITOSAMENTE! 🎉');
  process.exit(0);
}

testControllerDirectly().catch(err => {
  console.error('❌ Error inesperado en el test:', err);
  process.exit(1);
});
