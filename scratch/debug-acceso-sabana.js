// scratch/debug-acceso-sabana.js - Diagnóstico del problema de acceso a sábana
require('dotenv').config({ path: '../.env' });
const db = require('../db/knex');

async function main() {
  console.log('\n=== DIAGNÓSTICO: Acceso a /api/reportes/empresa/14/sabana ===\n');

  // 1. Empresa con id=14
  const empresa = await db('empresas').where({ id: 14 }).first();
  if (empresa) {
    console.log('✅ Empresa encontrada con id=14:');
    console.log('   id (numérico):', empresa.id);
    console.log('   empresa_id (slug):', empresa.empresa_id);
    console.log('   nombre:', empresa.nombre);
  } else {
    console.log('❌ NO existe empresa con id numérico = 14');
    // Listar todas
    const todas = await db('empresas').select('id', 'empresa_id', 'nombre');
    console.log('\nEmpresas existentes:');
    todas.forEach(e => console.log(`  id=${e.id} | empresa_id="${e.empresa_id}" | nombre="${e.nombre}"`));
  }

  // 2. Usuarios con rol admin/gerente que deberían tener acceso
  console.log('\n--- Usuarios admin/gerente en el sistema ---');
  const users = await db('users')
    .select('id', 'nombre', 'email', 'rol', 'empresa_id', 'is_active')
    .whereIn('rol', ['admin', 'gerente'])
    .limit(10);
  
  users.forEach(u => {
    console.log(`  id=${u.id} | empresa_id="${u.empresa_id}" | rol=${u.rol} | ${u.email}`);
  });

  // 3. Respuestas asociadas a empresa_id 14 o su slug
  console.log('\n--- Respuestas en tabla respuestas para empresa ---');
  if (empresa) {
    const respSlug = await db('respuestas').where({ empresa_id: empresa.empresa_id }).count('* as total').first();
    const respNum = await db('respuestas').where({ empresa_id: String(14) }).count('* as total').first();
    console.log(`  Por slug "${empresa.empresa_id}": ${respSlug?.total ?? 0} respuestas`);
    console.log(`  Por string "14": ${respNum?.total ?? 0} respuestas`);
  }

  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
