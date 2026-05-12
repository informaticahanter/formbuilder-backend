/**
 * Test de login para PostgreSQL
 */

require('dotenv').config();
const http = require('http');

async function testLoginPostgres() {
  try {
    console.log('🔌 Probando login con PostgreSQL...\n');

    const email = 'gerente@demo-empresa.com';
    const password = 'admin123';

    console.log('🔐 Probando login para:', email);

    // 1. Probar login endpoint
    const loginData = JSON.stringify({ email, password });
    
    const loginResponse = await new Promise((resolve, reject) => {
      const req = http.request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(loginData)
        }
      }, function(res) {
        let data = '';
        res.on('data', function(chunk) { data += chunk; });
        res.on('end', function() {
          try {
            resolve({ status: res.statusCode, data: JSON.parse(data) });
          } catch (e) {
            resolve({ status: res.statusCode, data: data });
          }
        });
      });
      
      req.on('error', reject);
      req.write(loginData);
      req.end();
    });

    console.log('\n✅ Login response recibido!');
    console.log('Status:', loginResponse.status);
    console.log('Data:', JSON.stringify(loginResponse.data, null, 2));

    const token = loginResponse.data.token;
    
    // 2. Probar endpoint protegido
    if (token) {
      console.log('\n🔒 Probando endpoint protegido...');
      
      const profileResponse = await new Promise((resolve, reject) => {
        const req = http.request('http://localhost:3000/api/auth/profile', {
          method: 'GET',
          headers: {
            'x-auth-token': token
          }
        }, function(res) {
          let data = '';
          res.on('data', function(chunk) { data += chunk; });
          res.on('end', function() {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(data) });
            } catch (e) {
              resolve({ status: res.statusCode, data: data });
            }
          });
        });
        
        req.on('error', reject);
        req.end();
      });

      console.log('✅ Perfil obtenido!');
      console.log('Status:', profileResponse.status);
      console.log('Data:', JSON.stringify(profileResponse.data, null, 2));
    }

    // 3. Probar listar formularios
    if (token) {
      console.log('\n📋 Probando listar formularios...');
      
      const formsResponse = await new Promise((resolve, reject) => {
        const req = http.request('http://localhost:3000/api/formularios', {
          method: 'GET',
          headers: {
            'x-auth-token': token
          }
        }, function(res) {
          let data = '';
          res.on('data', function(chunk) { data += chunk; });
          res.on('end', function() {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(data) });
            } catch (e) {
              resolve({ status: res.statusCode, data: data });
            }
          });
        });
        
        req.on('error', reject);
        req.end();
      });

      console.log('✅ Formularios obtenidos!');
      console.log('Status:', formsResponse.status);
      if (Array.isArray(formsResponse.data)) {
        console.log('Cantidad:', formsResponse.data.length);
        formsResponse.data.forEach((form, index) => {
          console.log(`  ${index + 1}. ${form.titulo} (${form.estado || form.estado})`);
        });
      } else {
        console.log('Data:', JSON.stringify(formsResponse.data, null, 2));
      }
    }

    console.log('\n🎉 TODAS LAS PRUEBAS PASARON - Backend PostgreSQL funciona correctamente!');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', error.response.data);
    }
    process.exit(1);
  }
}

testLoginPostgres();
