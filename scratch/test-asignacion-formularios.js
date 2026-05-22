const db = require('../db/knex');
const axios = require('axios');

const BASE = 'http://localhost:3000/api';

async function run() {
  // 1. Login como gerente
  console.log('1. Autenticando...');
  const loginRes = await axios.post(`${BASE}/auth/login`, {
    email: 'gerente@demo-empresa.com',
    password: 'admin123'
  });
  const token = loginRes.data.token;
  const headers = { 'x-auth-token': token };
  console.log('   ✅ Token obtenido, rol:', loginRes.data.user?.rol);

  // 2. Obtener empleados de la empresa
  console.log('\n2. Obteniendo empleados...');
  const empRes = await axios.get(`${BASE}/empresa/empleados`, { headers });
  const empleados = empRes.data?.data || [];
  console.log(`   ✅ ${empleados.length} empleados encontrados:`, empleados.map(e => e.nombre));

  // 3. Crear formulario tipo empresa (toda la empresa)
  console.log('\n3. Creando formulario "Toda la empresa"...');
  const f1 = await axios.post(`${BASE}/formularios`, {
    titulo: 'Test Asignacion Empresa',
    campos: [{ id: 'c1', tipo: 'texto_corto', label: '¿Cómo estás?', requerido: false }],
    asignacion: { tipo: 'empresa', usuariosIds: [] }
  }, { headers });
  console.log('   ✅ Creado ID:', f1.data?.data?.id, '| asignacion:', JSON.stringify(f1.data?.data?.asignacion));

  // 4. Crear formulario tipo usuarios específicos
  const usuarioIds = empleados.slice(0, 1).map(e => e.id);
  console.log(`\n4. Creando formulario para usuario(s) específico(s):`, usuarioIds);
  const f2 = await axios.post(`${BASE}/formularios`, {
    titulo: 'Test Asignacion Usuario',
    campos: [{ id: 'c1', tipo: 'texto_corto', label: 'Campo prueba', requerido: false }],
    asignacion: { tipo: 'usuarios', usuariosIds: usuarioIds }
  }, { headers });
  console.log('   ✅ Creado ID:', f2.data?.data?.id, '| asignacion:', JSON.stringify(f2.data?.data?.asignacion));

  // 5. Verificar en BD directamente
  console.log('\n5. Verificando en BD...');
  const ids = [f1.data?.data?.id, f2.data?.data?.id].filter(Boolean);
  const registros = await db('formularios')
    .whereIn('id', ids)
    .select('id', 'titulo', 'asignacion');
  registros.forEach(r => {
    console.log(`   ID ${r.id}: "${r.titulo}" -> asignacion:`, JSON.stringify(r.asignacion));
  });

  // 6. Reasignar via PUT
  const f1Id = f1.data?.data?.id;
  if (f1Id && usuarioIds.length > 0) {
    console.log('\n6. Reasignando formulario empresa -> usuario específico...');
    const reasig = await axios.put(`${BASE}/formularios/${f1Id}`, {
      asignacion: { tipo: 'usuarios', usuariosIds: usuarioIds }
    }, { headers });
    console.log('   ✅ Reasignado:', JSON.stringify(reasig.data?.data?.asignacion));
  }

  // Cleanup
  await db('formularios').whereIn('id', ids).update({ activo: false });
  console.log('\n✅ Todos los tests pasaron. Formularios de prueba desactivados.');
  await db.destroy();
}

run().catch(e => {
  console.error('❌ Error:', e.response?.data || e.message);
  process.exit(1);
});
