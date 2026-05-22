require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const http = require('http');

const makeReq = (url, method, headers = {}, body = null) => new Promise((resolve, reject) => {
  const opts = { method, headers: { 'Content-Type': 'application/json', ...headers } };
  const req = http.request(url, opts, res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => {
      try { resolve({ status: res.statusCode, body: JSON.parse(d) }); }
      catch (e) { resolve({ status: res.statusCode, body: d }); }
    });
  });
  req.on('error', reject);
  if (body) req.write(JSON.stringify(body));
  req.end();
});

async function run() {
  console.log('🔐 Login gerente...');
  const login = await makeReq('http://localhost:3000/api/auth/login', 'POST', {}, {
    email: 'gerente@demo-empresa.com',
    password: 'admin123'
  });
  if (login.status !== 200) { console.error('❌ Login fallido:', login.body); return; }
  const token = login.body.token;
  console.log('✅ Login OK\n');

  // ─── 1. GET branding ──────────────────────────────────────────────────────
  console.log('📥 1. GET /api/empresa/branding (leer configuración actual)...');
  const getBranding = await makeReq('http://localhost:3000/api/empresa/branding', 'GET', { 'x-auth-token': token });
  console.log(`   Status: ${getBranding.status}`);
  if (getBranding.status === 200) {
    console.log('   ✅ Branding actual:', getBranding.body.data);
  } else {
    console.error('   ❌ Error:', getBranding.body);
    return;
  }
  console.log();

  // ─── 2. PUT branding (actualizar colores + nombre) ────────────────────────
  console.log('📥 2. PUT /api/empresa/branding (actualizar colores y nombre de app)...');
  const putBranding = await makeReq('http://localhost:3000/api/empresa/branding', 'PUT',
    { 'x-auth-token': token },
    {
      nombreApp:       'Demo Forms Pro',
      colorPrimario:   '#6366F1',
      colorSecundario: '#0F172A'
    }
  );
  console.log(`   Status: ${putBranding.status}`);
  if (putBranding.status === 200) {
    console.log('   ✅ Branding guardado:', putBranding.body.data);
  } else {
    console.error('   ❌ Error:', putBranding.body);
    return;
  }
  console.log();

  // ─── 3. Verificar que los cambios persisten ───────────────────────────────
  console.log('📥 3. GET /api/empresa/branding (verificar persistencia)...');
  const getBranding2 = await makeReq('http://localhost:3000/api/empresa/branding', 'GET', { 'x-auth-token': token });
  console.log(`   Status: ${getBranding2.status}`);
  if (getBranding2.status === 200) {
    const d = getBranding2.body.data;
    const ok = d.colorPrimario === '#6366F1' && d.colorSecundario === '#0F172A' && d.nombreApp === 'Demo Forms Pro';
    console.log(ok ? '   ✅ Datos persisten correctamente:' : '   ⚠️  Datos NO coinciden:', d);
  } else {
    console.error('   ❌ Error:', getBranding2.body);
    return;
  }
  console.log();

  // ─── 4. Validación de color inválido ─────────────────────────────────────
  console.log('📥 4. PUT /api/empresa/branding (color inválido - debe dar 400)...');
  const putInvalid = await makeReq('http://localhost:3000/api/empresa/branding', 'PUT',
    { 'x-auth-token': token },
    { colorPrimario: 'rojo' }
  );
  console.log(`   Status: ${putInvalid.status}`);
  if (putInvalid.status === 400) {
    console.log('   ✅ Validación correcta - color inválido rechazado:', putInvalid.body.code);
  } else {
    console.error('   ❌ Debería haber rechazado el color inválido. Respuesta:', putInvalid.body);
  }
  console.log();

  // ─── 5. Restaurar branding original ──────────────────────────────────────
  console.log('📥 5. PUT /api/empresa/branding (restaurar valores originales)...');
  const restore = await makeReq('http://localhost:3000/api/empresa/branding', 'PUT',
    { 'x-auth-token': token },
    {
      nombreApp:       'Demo Forms',
      colorPrimario:   '#3B82F6',
      colorSecundario: '#10B981'
    }
  );
  console.log(`   Status: ${restore.status}`);
  if (restore.status === 200) {
    console.log('   ✅ Branding restaurado:', restore.body.data);
  } else {
    console.error('   ❌ Error:', restore.body);
  }
  console.log();

  // ─── 6. GET /api/empresa (verificar que branding aparece en info general) ──
  console.log('📥 6. GET /api/empresa (branding incluido en respuesta general)...');
  const getEmpresa = await makeReq('http://localhost:3000/api/empresa', 'GET', { 'x-auth-token': token });
  console.log(`   Status: ${getEmpresa.status}`);
  if (getEmpresa.status === 200) {
    const b = getEmpresa.body.data?.branding;
    console.log('   ✅ Branding en /api/empresa:', b || 'campo branding no presente');
  } else {
    console.error('   ❌ Error:', getEmpresa.body);
  }
}

run().catch(console.error);
