/**
 * Test directo del endpoint /api/admin/metrics
 */

require('dotenv').config();
const http = require('http');

async function testAdminMetrics() {
  try {
    console.log('🔍 Test directo de /api/admin/metrics...\n');

    // 1. Primero hacer login para obtener token
    const loginData = JSON.stringify({
      email: 'super@sistema.com',
      password: 'admin123'
    });
    
    console.log('1. Haciendo login...');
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
            const parsed = JSON.parse(data);
            resolve({ status: res.statusCode, data: parsed });
          } catch (e) {
            resolve({ status: res.statusCode, data: data });
          }
        });
      });
      
      req.on('error', reject);
      req.write(loginData);
      req.end();
    });

    if (loginResponse.status !== 200 || !loginResponse.data.token) {
      console.log('❌ Login fallido');
      console.log('Status:', loginResponse.status);
      console.log('Data:', JSON.stringify(loginResponse.data, null, 2));
      return;
    }

    const token = loginResponse.data.token;
    console.log('✅ Login exitoso, token obtenido');

    // 2. Probar endpoint de metrics con diferentes headers
    console.log('\n2. Probando /api/admin/metrics...');
    
    const testCases = [
      {
        name: 'Con x-auth-token',
        headers: { 'x-auth-token': token }
      },
      {
        name: 'Con Authorization Bearer',
        headers: { 'Authorization': `Bearer ${token}` }
      },
      {
        name: 'Con auth (sin prefijo)',
        headers: { 'auth': token }
      }
    ];

    for (const testCase of testCases) {
      console.log(`\n   📋 ${testCase.name}:`);
      
      try {
        const metricsResponse = await new Promise((resolve, reject) => {
          const req = http.request('http://localhost:3000/api/admin/metrics', {
            method: 'GET',
            headers: testCase.headers
          }, function(res) {
            let data = '';
            res.on('data', function(chunk) { data += chunk; });
            res.on('end', function() {
              try {
                const parsed = JSON.parse(data);
                resolve({ status: res.statusCode, data: parsed });
              } catch (e) {
                resolve({ status: res.statusCode, data: data });
              }
            });
          });
          
          req.on('error', reject);
          req.setTimeout(5000, function() {
            req.destroy();
            reject(new Error('Timeout'));
          });
          req.end();
        });

        console.log(`     Status: ${metricsResponse.status}`);
        
        if (metricsResponse.status === 200) {
          console.log('     ✅ Exitoso');
          console.log(`     Data: ${JSON.stringify(metricsResponse.data).substring(0, 100)}...`);
        } else {
          console.log('     ❌ Fallido');
          console.log(`     Error: ${JSON.stringify(metricsResponse.data, null, 2)}`);
        }
        
      } catch (error) {
        console.log(`     ❌ Error: ${error.message}`);
      }
    }

    // 3. Verificar logs del servidor
    console.log('\n3. Revisa la consola del servidor para ver los logs de debug...');
    console.log('   Deberías ver los logs del middleware verifyToken');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testAdminMetrics();
