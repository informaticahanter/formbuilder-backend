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

  console.log('📥 Probando GET /api/market/templates...');
  try {
    const get = await makeReq('http://localhost:3000/api/market/templates', 'GET', { 'x-auth-token': token });
    console.log(`   Status: ${get.status}`);
    if (get.status === 200) {
      console.log(`   ✅ Éxito! Templates encontrados:`, get.body.length);
      console.log(`   Ejemplo:`, JSON.stringify(get.body[0] || {}).substring(0, 150) + '...');
    } else {
      console.error(`   ❌ Error:`, get.body);
    }
  } catch (e) {
    console.error(`   ❌ Error petición:`, e.message);
  }
}

run().catch(console.error);
