/**
 * Script de inspección de formularios
 */
require('dotenv').config();
const knex = require('../db/knex');

async function run() {
  try {
    const formularios = await knex('formularios').select('*').whereIn('id', [64, 65, 77, 79]);
    formularios.forEach(f => {
      console.log(`\n--- Formulario ID: ${f.id} (${f.titulo}) ---`);
      console.log('Campos:', typeof f.campos === 'string' ? f.campos : JSON.stringify(f.campos, null, 2));
    });
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await knex.destroy();
  }
}

run();
