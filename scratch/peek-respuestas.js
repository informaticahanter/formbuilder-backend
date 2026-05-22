/**
 * Script de inspección de respuestas reales
 */
require('dotenv').config();
const knex = require('../db/knex');

async function run() {
  try {
    const respuestas = await knex('respuestas').select('*').orderBy('id', 'desc').limit(5);
    console.log(`📋 Total respuestas encontradas: ${respuestas.length}`);
    respuestas.forEach(r => {
      console.log(`\n--- Respuesta ID: ${r.id} ---`);
      console.log(`Formulario ID: ${r.formulario_id}`);
      console.log(`Empresa ID: ${r.empresa_id}`);
      console.log(`Usuario ID: ${r.usuario_id}`);
      console.log(`Fecha Envío: ${r.fecha_envio}`);
      console.log('Datos:', typeof r.datos === 'string' ? r.datos : JSON.stringify(r.datos));
    });
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await knex.destroy();
  }
}

run();
