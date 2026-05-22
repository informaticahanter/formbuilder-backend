/**
 * scripts/fix-fields-ids.js
 * Script para corregir todos los formularios existentes en la base de datos (PostgreSQL y MongoDB).
 * Asegura que cada campo en el array 'campos' tenga ambas propiedades 'id' y '_id' con el mismo valor.
 *
 * Ejecución: node scripts/fix-fields-ids.js
 */

require('dotenv').config();
const path = require('path');
const db = require('../db/knex');

async function fixPostgres() {
  console.log('🔍 Buscando formularios en PostgreSQL...');
  try {
    const formularios = await db('formularios').select('id', 'titulo', 'campos');
    console.log(`📋 Se encontraron ${formularios.length} formularios en PostgreSQL.`);

    let corregidos = 0;

    for (const form of formularios) {
      let campos = form.campos;
      
      // Manejar si campos viene serializado como string
      if (typeof campos === 'string') {
        try {
          campos = JSON.parse(campos);
        } catch (e) {
          console.error(`  ❌ Error al parsear campos del formulario ID ${form.id}:`, e.message);
          continue;
        }
      }

      if (!Array.isArray(campos)) {
        console.log(`  ⚠️  El formulario ID ${form.id} ("${form.titulo}") no tiene un array de campos válido.`);
        continue;
      }

      let cambioRealizado = false;
      const camposCorregidos = campos.map(campo => {
        if (!campo.id && !campo._id) {
          const nuevoId = `campo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          campo.id = nuevoId;
          campo._id = nuevoId;
          cambioRealizado = true;
        } else if (campo.id && !campo._id) {
          campo._id = campo.id;
          cambioRealizado = true;
        } else if (!campo.id && campo._id) {
          campo.id = campo._id;
          cambioRealizado = true;
        } else if (campo.id !== campo._id) {
          // Si difieren, sincronizar a id
          campo._id = campo.id;
          cambioRealizado = true;
        }
        return campo;
      });

      if (cambioRealizado) {
        await db('formularios')
          .where({ id: form.id })
          .update({
            campos: JSON.stringify(camposCorregidos),
            updated_at: new Date()
          });
        console.log(`  ✅ Formulario ID ${form.id} ("${form.titulo}") corregido con éxito.`);
        corregidos++;
      }
    }

    console.log(`🎉 Proceso en PostgreSQL terminado. Se actualizaron ${corregidos} formularios.`);
  } catch (error) {
    console.error('❌ Error durante la corrección en PostgreSQL:', error.message);
  }
}

async function fixMongo() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.log('ℹ️ MONGO_URI no definida en el .env, saltando corrección de MongoDB.');
    return;
  }

  const mongoose = require('mongoose');
  console.log('🔍 Conectando a MongoDB para corregir formularios...');
  try {
    await mongoose.connect(mongoUri);
    console.log('✅ MongoDB conectado.');

    const FormularioSchema = new mongoose.Schema({}, { strict: false });
    const Formulario = mongoose.models.Formulario || mongoose.model('Formulario', FormularioSchema, 'formularios');

    const formularios = await Formulario.find({});
    console.log(`📋 Se encontraron ${formularios.length} formularios en MongoDB.`);

    let corregidos = 0;

    for (const form of formularios) {
      const campos = form.get('campos');
      if (!Array.isArray(campos)) continue;

      let cambioRealizado = false;
      const camposCorregidos = campos.map(campo => {
        if (!campo.id && !campo._id) {
          const nuevoId = `campo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          campo.id = nuevoId;
          campo._id = nuevoId;
          cambioRealizado = true;
        } else if (campo.id && !campo._id) {
          campo._id = campo.id;
          cambioRealizado = true;
        } else if (!campo.id && campo._id) {
          campo.id = campo._id;
          cambioRealizado = true;
        } else if (campo.id !== campo._id) {
          campo._id = campo.id;
          cambioRealizado = true;
        }
        return campo;
      });

      if (cambioRealizado) {
        form.set('campos', camposCorregidos);
        form.markModified('campos');
        await form.save();
        console.log(`  ✅ Formulario MongoDB ID ${form._id} ("${form.get('titulo')}") corregido con éxito.`);
        corregidos++;
      }
    }

    console.log(`🎉 Proceso en MongoDB terminado. Se actualizaron ${corregidos} formularios.`);
    await mongoose.connection.close();
    console.log('👋 Conexión a MongoDB cerrada.');
  } catch (error) {
    console.error('❌ Error durante la corrección en MongoDB:', error.message);
  }
}

async function run() {
  console.log('🚀 INICIANDO SCRIPT DE CORRECCIÓN DE IDs DE CAMPOS\n');
  
  if (process.env.USE_POSTGRES === 'postgres') {
    await fixPostgres();
  }
  
  try {
    await fixMongo();
  } catch (e) {
    // Si no tiene instalado mongoose o falla la carga, ignorar pacíficamente
    console.log('ℹ️ Corrección de MongoDB omitida o no disponible.');
  }
  
  // Cerrar conexión Postgres
  try {
    await db.destroy();
  } catch (e) {}

  console.log('\n👋 Script finalizado.');
  process.exit(0);
}

run();
