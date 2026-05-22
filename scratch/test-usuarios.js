require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const http = require('http');

const makeReq = (url, method, headers = {}, body = null) => new Promise((resolve, reject) => {
  const opts = { method, headers: { 'Content-Type': 'application/json', ...headers } };
  const req = http.request(url, opts, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => resolve({ status: res.statusCode, body: d ? JSON.parse(d) : null }));
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

async function run() {
  console.log('🔐 Login gerente...');
  const login = await makeReq('http://localhost:3000/api/auth/login', 'POST', {}, { email: 'gerente@demo-empresa.com', password: 'admin123' });
  if (login.status !== 200) { console.error('❌ Login fallido:', login.body); return; }
  const token = login.body.token;
  console.log('✅ Login OK. Token recibido.\n');

  // 1. GET /api/usuarios/equipo
  console.log('📥 1. Probando GET /api/usuarios/equipo...');
  const getEquipo = await makeReq('http://localhost:3000/api/usuarios/equipo', 'GET', { 'x-auth-token': token });
  console.log(`   Status: ${getEquipo.status}`);
  if (getEquipo.status === 200) {
    console.log(`   ✅ Éxito! Miembros del equipo encontrados:`, getEquipo.body.count);
    console.log(`   Miembros:`, getEquipo.body.data.map(u => ({ id: u.id, email: u.email, rol: u.rol, activo: u.is_active })));
  } else {
    console.error(`   ❌ Error:`, getEquipo.body);
    return;
  }
  console.log();

  // 2. POST /api/usuarios/registro-equipo
  console.log('📥 2. Probando POST /api/usuarios/registro-equipo...');
  const randomEmail = `empleado-${Date.now()}@demo-empresa.com`;
  const postCreate = await makeReq('http://localhost:3000/api/usuarios/registro-equipo', 'POST', { 'x-auth-token': token }, {
    nombre: 'Empleado Temporal',
    email: randomEmail,
    password: 'password123',
    rol: 'empleado'
  });
  console.log(`   Status: ${postCreate.status}`);
  let createdUser = null;
  if (postCreate.status === 201) {
    createdUser = postCreate.body.data;
    console.log(`   ✅ Éxito! Usuario creado:`, createdUser);
  } else {
    console.error(`   ❌ Error:`, postCreate.body);
    return;
  }
  console.log();

  if (!createdUser || !createdUser._id) {
    console.error('❌ No se obtuvo el ID del usuario creado.');
    return;
  }
  const createdId = createdUser._id;

  // 3. PATCH /api/usuarios/:id/activar
  console.log(`📥 3. Probando PATCH /api/usuarios/${createdId}/activar (Desactivar)...`);
  const patchActivar = await makeReq(`http://localhost:3000/api/usuarios/${createdId}/activar`, 'PATCH', { 'x-auth-token': token });
  console.log(`   Status: ${patchActivar.status}`);
  if (patchActivar.status === 200) {
    console.log(`   ✅ Éxito! Respuesta:`, patchActivar.body);
  } else {
    console.error(`   ❌ Error:`, patchActivar.body);
  }
  console.log();

  // 4. DELETE /api/usuarios/:id
  console.log(`📥 4. Probando DELETE /api/usuarios/${createdId}...`);
  const deleteUser = await makeReq(`http://localhost:3000/api/usuarios/${createdId}`, 'DELETE', { 'x-auth-token': token });
  console.log(`   Status: ${deleteUser.status}`);
  if (deleteUser.status === 200) {
    console.log(`   ✅ Éxito! Respuesta:`, deleteUser.body);
  } else {
    console.error(`   ❌ Error:`, deleteUser.body);
  }
}

run().catch(console.error);
