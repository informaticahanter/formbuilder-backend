/**
 * Test de backend en producción
 */

require('dotenv').config();
const http = require('http');

async function testProductionBackend() {
  try {
    console.log('🌐 Test de backend en producción...\n');

    // 1. Probar conexión al backend de producción
    console.log('1. Probando conexión a https://formbuilderb.hantermetals.com...');
    
    try {
      const loginResponse = await new Promise((resolve, reject) => {
        const loginData = JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        });
        
        const req = http.request('https://formbuilderb.hantermetals.com/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(loginData),
            'Origin': 'https://formbuilderf.hantermetals.com'
          }
        }, function(res) {
          let data = '';
          res.on('data', function(chunk) { data += chunk; });
          res.on('end', function() {
            try {
              const parsed = JSON.parse(data);
              resolve({ status: res.statusCode, data: parsed, headers: res.headers });
            } catch (e) {
              resolve({ status: res.statusCode, data: data, headers: res.headers });
            }
          });
        });
        
        req.on('error', reject);
        req.setTimeout(10000, function() {
          req.destroy();
          reject(new Error('Timeout'));
        });
        
        req.write(loginData);
        req.end();
      });

      console.log('   Status:', loginResponse.status);
      console.log('   Headers:', JSON.stringify(loginResponse.headers, null, 2));
      console.log('   Data:', JSON.stringify(loginResponse.data, null, 2));

      if (loginResponse.status === 200 && loginResponse.data.token) {
        console.log('   ✅ Backend de producción accesible');
        
        // 2. Probar endpoint protegido
        console.log('\n2. Probando endpoint protegido...');
        const token = loginResponse.data.token;
        
        const profileResponse = await new Promise((resolve, reject) => {
          const req = http.request('https://formbuilderb.hantermetals.com/api/auth/profile', {
            method: 'GET',
            headers: {
              'x-auth-token': token,
              'Origin': 'https://formbuilderf.hantermetals.com'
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
          req.setTimeout(10000, function() {
            req.destroy();
            reject(new Error('Timeout'));
          });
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
          const req = http.request('https://formbuilderb.hantermetals.com/api/admin/metrics', {
            method: 'GET',
            headers: {
              'x-auth-token': token,
              'Origin': 'https://formbuilderf.hantermetals.com'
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
          req.setTimeout(10000, function() {
            req.destroy();
            reject(new Error('Timeout'));
          });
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
        console.log('   ❌ Login fallido en producción');
        console.log('   Error:', loginResponse.data);
      }

    } catch (error) {
      console.log('   ❌ Error conectando a producción:', error.message);
      
      // 4. Probar conexión local para comparar
      console.log('\n4. Probando conexión local para comparar...');
      
      try {
        const localResponse = await new Promise((resolve, reject) => {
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
          req.setTimeout(5000, function() {
            req.destroy();
            reject(new Error('Timeout'));
          });
          
          req.write(loginData);
          req.end();
        });

        console.log('   Status local:', localResponse.status);
        if (localResponse.status === 200) {
          console.log('   ✅ Backend local funciona');
        } else {
          console.log('   ❌ Backend local también falla');
        }
        
      } catch (localError) {
        console.log('   ❌ Error local:', localError.message);
      }
    }

    console.log('\n🎉 Test completado');
    console.log('\n📋 Diagnóstico:');
    console.log('   1. Backend local: PostgreSQL con localhost');
    console.log('   2. Frontend: Configurado para producción');
    console.log('   3. Necesita: Backend en producción con PostgreSQL');
    console.log('   4. O: Proxy/reverse proxy de localhost a producción');

  } catch (error) {
    console.error('\n❌ Error general:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testProductionBackend();
