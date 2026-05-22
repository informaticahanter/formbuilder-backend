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

  const endpoints = [
    { name: 'GET /api/empresa', path: '/api/empresa' },
    { name: 'GET /api/empresa/limits', path: '/api/empresa/limits' },
    { name: 'GET /api/empresa/usage', path: '/api/empresa/usage' },
    { name: 'GET /api/empresa/pagos', path: '/api/empresa/pagos' },
    { name: 'GET /api/empresa/metrics', path: '/api/empresa/metrics' }
  ];

  for (const ep of endpoints) {
    console.log(`📥 Probando ${ep.name}...`);
    try {
      const get = await makeReq(`http://localhost:3000${ep.path}`, 'GET', { 'x-auth-token': token });
      console.log(`   Status: ${get.status}`);
      if (get.status === 200) {
        console.log(`   ✅ Éxito:`, JSON.stringify(get.body).substring(0, 150) + '...');
      } else {
        console.error(`   ❌ Error:`, get.body);
      }
    } catch (e) {
      console.error(`   ❌ Error petición:`, e.message);
    }
    console.log();
  }
}

run().catch(console.error);
