// scratch/test-perfil.js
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
  console.log('🔐 Login...');
  const login = await makeReq('http://localhost:3000/api/auth/login', 'POST', {}, { email: 'super@sistema.com', password: 'admin123' });
  if (login.status !== 200) { console.error('❌ Login fallido:', login.body); return; }
  const token = login.body.token;
  console.log('✅ Login OK\n');

  // GET perfil
  console.log('📥 GET /api/usuarios/perfil...');
  const get = await makeReq('http://localhost:3000/api/usuarios/perfil', 'GET', { 'x-auth-token': token });
  console.log(`   Status: ${get.status}`);
  if (get.status === 200) {
    console.log('   ✅ Perfil recibido:');
    console.log('   nombre:', get.body.data.nombre);
    console.log('   email:', get.body.data.email);
    console.log('   fotoUrl:', get.body.data.fotoUrl);
    console.log('   perfil.dni:', get.body.data.perfil?.dni);
    console.log('   perfil.telefono:', get.body.data.perfil?.telefono);
  } else {
    console.error('   ❌ Error:', get.body);
  }

  // PUT perfil - actualizar dni y telefono
  console.log('\n📤 PUT /api/usuarios/perfil (actualizar dni y telefono)...');
  const put = await makeReq('http://localhost:3000/api/usuarios/perfil', 'PUT', { 'x-auth-token': token }, {
    perfil: { dni: 'ADM-001', telefono: '+1-555-0100' }
  });
  console.log(`   Status: ${put.status}`);
  if (put.status === 200) {
    console.log('   ✅ Actualizado:');
    console.log('   perfil.dni:', put.body.data.perfil?.dni);
    console.log('   perfil.telefono:', put.body.data.perfil?.telefono);
  } else {
    console.error('   ❌ Error:', put.body);
  }

  // GET perfil de nuevo para confirmar persistencia
  console.log('\n📥 GET /api/usuarios/perfil (verificar persistencia)...');
  const verify = await makeReq('http://localhost:3000/api/usuarios/perfil', 'GET', { 'x-auth-token': token });
  console.log(`   Status: ${verify.status}`);
  if (verify.status === 200) {
    console.log('   ✅ DNI persistido:', verify.body.data.perfil?.dni);
    console.log('   ✅ Teléfono persistido:', verify.body.data.perfil?.telefono);
  } else {
    console.error('   ❌ Error:', verify.body);
  }
}

run().catch(console.error);
