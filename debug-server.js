/**
 * Debug del servidor en vivo
 */

require('dotenv').config();
const http = require('http');

async function debugServer() {
  try {
    console.log('🔍 Debug del servidor en vivo...\n');

    const email = 'gerente@demo-empresa.com';
    const password = 'admin123';

    // 1. Probar login endpoint con logs del servidor
    const loginData = JSON.stringify({ email, password });
    
    console.log('Enviando request...');
    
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

    console.log('Response status:', loginResponse.status);
    console.log('Response data:', JSON.stringify(loginResponse.data, null, 2));

    if (loginResponse.status === 200 && loginResponse.data.token) {
      console.log('\n✅ Login exitoso! Probando endpoint protegido...');
      
      // 2. Probar endpoint protegido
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

      console.log('Profile status:', profileResponse.status);
      console.log('Profile data:', JSON.stringify(profileResponse.data, null, 2));

      // 3. Probar listar formularios
      if (profileResponse.status === 200) {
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

        console.log('Formularios status:', formsResponse.status);
        if (Array.isArray(formsResponse.data)) {
          console.log('Formularios encontrados:', formsResponse.data.length);
          formsResponse.data.forEach((form, index) => {
            console.log(`  ${index + 1}. ${form.titulo} (${form.estado})`);
          });
        } else {
          console.log('Formularios data:', JSON.stringify(formsResponse.data, null, 2));
        }
      }
    }

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugServer();
