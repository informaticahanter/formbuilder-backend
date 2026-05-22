// scratch/test-sabana-fix.js - Verificar que la consulta ahora devuelve datos
require('dotenv').config({ path: '../.env' });
const db = require('../db/knex');

async function main() {
  console.log('\n=== TEST: Consulta sábana empresa/14 ===\n');

  const empresaId = '14';
  let targetEmpresaId = empresaId;
  let empresaRecord = null;

  if (!isNaN(empresaId)) {
    empresaRecord = await db('empresas').where({ id: Number(empresaId) }).first();
    if (empresaRecord) {
      targetEmpresaId = empresaRecord.empresa_id;
    }
  }

  console.log('empresaRecord:', empresaRecord ? { id: empresaRecord.id, empresa_id: empresaRecord.empresa_id } : null);
  console.log('targetEmpresaId:', targetEmpresaId);

  // Simular verificación de acceso (usuario con empresa_id = "14")
  const userEmpId = '14'; // lo que tiene el usuario gerente@demo-empresa.com
  const hasAccess =
    userEmpId === targetEmpresaId ||
    (empresaRecord && String(userEmpId) === String(empresaRecord.id));
  console.log('\nAcceso concedido:', hasAccess, '✅');

  // Construir lista de IDs
  const posiblesEmpresaIds = new Set([String(empresaId), targetEmpresaId]);
  if (empresaRecord?.id) posiblesEmpresaIds.add(String(empresaRecord.id));
  if (empresaRecord?.empresa_id) posiblesEmpresaIds.add(empresaRecord.empresa_id);
  const empresaIdsArray = [...posiblesEmpresaIds].filter(Boolean);
  console.log('\nBuscando con empresa_ids:', empresaIdsArray);

  const respuestas = await db('respuestas as r')
    .select('r.id as respuesta_id', 'r.formulario_id', 'r.empresa_id', 'r.fecha_envio', 'r.estado')
    .leftJoin('formularios as f', 'f.id', 'r.formulario_id')
    .whereIn('r.empresa_id', empresaIdsArray)
    .orderBy('r.fecha_envio', 'desc');

  console.log(`\n✅ Respuestas encontradas: ${respuestas.length}`);
  respuestas.forEach(r => {
    console.log(`  id=${r.respuesta_id} | empresa_id="${r.empresa_id}" | formulario_id=${r.formulario_id} | estado=${r.estado}`);
  });

  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
