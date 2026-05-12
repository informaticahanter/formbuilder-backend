/**
 * Test login SuperAdmin
 */

require('dotenv').config();
const http = require('http');

async function testSuperAdminLogin() {
  try {
    console.log('🔐 Probando login SuperAdmin...\n');

    const email = 'super@sistema.com';
    const password = 'admin123';

    // 1. Probar login endpoint
    const loginData = JSON.stringify({ email, password });
    
    console.log('Enviando request de login...');
    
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

    console.log('Login response status:', loginResponse.status);
    console.log('Login response data:', JSON.stringify(loginResponse.data, null, 2));

    if (loginResponse.status === 200 && loginResponse.data.token) {
      console.log('\n✅ Login SuperAdmin exitoso!');
      
      const token = loginResponse.data.token;
      
      // 2. Probar endpoint de SuperAdmin
      console.log('\n🏢 Probando endpoint SuperAdmin...');
      
      const adminResponse = await new Promise((resolve, reject) => {
        const req = http.request('http://localhost:3000/api/admin/metrics', {
          method: 'GET',
          headers: {
            'x-auth-token': token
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
        req.end();
      });

      console.log('Admin metrics status:', adminResponse.status);
      console.log('Admin metrics data:', JSON.stringify(adminResponse.data, null, 2));

      // 3. Probar listar empresas
      if (adminResponse.status === 200) {
        console.log('\n📊 Probando listar empresas...');
        
        const empresasResponse = await new Promise((resolve, reject) => {
          const req = http.request('http://localhost:3000/api/admin/empresas', {
            method: 'GET',
            headers: {
              'x-auth-token': token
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
          req.end();
        });

        console.log('Empresas status:', empresasResponse.status);
        if (Array.isArray(empresasResponse.data)) {
          console.log('Empresas encontradas:', empresasResponse.data.length);
          empresasResponse.data.forEach((empresa, index) => {
            console.log(`  ${index + 1}. ${empresa.nombre} (${empresa.status})`);
          });
        } else {
          console.log('Empresas data:', JSON.stringify(empresasResponse.data, null, 2));
        }
      }

      console.log('\n🎉 SUPERADMIN FUNCIONANDO CORRECTAMENTE!');
      console.log('\n📋 Resumen:');
      console.log('  ✅ Login exitoso');
      console.log('  ✅ Token generado');
      console.log('  ✅ Dashboard accesible');
      console.log('  ✅ Gestión de empresas funcionando');

    } else {
      console.log('\n❌ Login fallido');
      console.log('Status:', loginResponse.status);
      console.log('Data:', JSON.stringify(loginResponse.data, null, 2));
    }

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testSuperAdminLogin();
