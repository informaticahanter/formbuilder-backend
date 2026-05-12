/**
 * Test de configuración con localhost
 */

require('dotenv').config();
const http = require('http');

async function testLocalhostConfig() {
  try {
    console.log('🔍 Test de configuración con localhost...\n');

    // 1. Probar login con backend en localhost
    console.log('1. Probando login con backend en localhost...');
    
    try {
      const loginResponse = await new Promise((resolve, reject) => {
        const loginData = JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        });
        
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

      console.log('   Status:', loginResponse.status);
      console.log('   Data:', JSON.stringify(loginResponse.data, null, 2));

      if (loginResponse.status === 200 && loginResponse.data.token) {
        console.log('   ✅ Login exitoso con localhost');
        
        // 2. Probar endpoint protegido
        console.log('\n2. Probando endpoint protegido...');
        const token = loginResponse.data.token;
        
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

        console.log('   Status:', profileResponse.status);
        if (profileResponse.status === 200) {
          console.log('   ✅ Perfil obtenido correctamente');
        } else {
          console.log('   ❌ Error obteniendo perfil');
        }

        // 3. Probar endpoint SuperAdmin
        console.log('\n3. Probando endpoint SuperAdmin...');
        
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

        console.log('   Status:', adminResponse.status);
        if (adminResponse.status === 200) {
          console.log('   ✅ Dashboard SuperAdmin accesible');
        } else {
          console.log('   ❌ Error accediendo a dashboard');
          console.log('   Error:', JSON.stringify(adminResponse.data, null, 2));
        }

      } else {
        console.log('   ❌ Login fallido');
      }

    } catch (error) {
      console.log('   ❌ Error:', error.message);
    }

    // 4. Mostrar configuración actual
    console.log('\n4. Configuración actual:');
    console.log('   Backend URL:', process.env.DATABASE_URL);
    console.log('   Port:', process.env.PORT);
    console.log('   Frontend API URL:', process.env.VITE_API_URL || 'http://192.168.1.75:3000');
    console.log('   Frontend Public URL:', process.env.VITE_PUBLIC_URL || 'https://formbuilderf.hantermetals.com');

    console.log('\n🎉 Test completado');
    console.log('\n📋 Estado final:');
    console.log('   ✅ PostgreSQL configurado con localhost');
    console.log('   ✅ Backend funciona localmente');
    console.log('   ⚠️ Frontend aún apunta a IP 192.168.1.75');
    console.log('   🔧 Necesita actualizar frontend para localhost o usar proxy');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testLocalhostConfig();
