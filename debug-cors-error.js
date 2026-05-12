/**
 * Debug del error CORS y login 500
 */

require('dotenv').config();
const http = require('http');

async function debugCORSError() {
  try {
    console.log('🔍 Debug del error CORS y login 500...\n');

    // 1. Probar login directo al backend (sin CORS)
    console.log('1. Probando login directo al backend...');
    
    try {
      const directResponse = await new Promise((resolve, reject) => {
        const loginData = JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        });
        
        const req = http.request('http://192.168.1.75:3000/api/auth/login', {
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
              resolve({ status: res.statusCode, data: parsed, headers: res.headers });
            } catch (e) {
              resolve({ status: res.statusCode, data: data, headers: res.headers });
            }
          });
        });
        
        req.on('error', reject);
        req.write(loginData);
        req.end();
      });

      console.log('   Status:', directResponse.status);
      console.log('   Headers:', JSON.stringify(directResponse.headers, null, 2));
      console.log('   Data:', JSON.stringify(directResponse.data, null, 2));

      if (directResponse.status === 200) {
        console.log('   ✅ Login directo al backend funciona');
      } else {
        console.log('   ❌ Login directo al backend falla');
      }

    } catch (error) {
      console.log('   ❌ Error en login directo:', error.message);
    }

    // 2. Probar OPTIONS para CORS
    console.log('\n2. Probando OPTIONS para CORS...');
    
    try {
      const optionsResponse = await new Promise((resolve, reject) => {
        const req = http.request('http://192.168.1.75:3000/api/auth/login', {
          method: 'OPTIONS',
          headers: {
            'Origin': 'https://formbuilderf.hantermetals.com',
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'Content-Type, x-auth-token'
          }
        }, function(res) {
          let data = '';
          res.on('data', function(chunk) { data += chunk; });
          res.on('end', function() {
            resolve({ status: res.statusCode, headers: res.headers });
          });
        });
        
        req.on('error', reject);
        req.end();
      });

      console.log('   Status:', optionsResponse.status);
      console.log('   Headers:', JSON.stringify(optionsResponse.headers, null, 2));

      if (optionsResponse.status === 200 || optionsResponse.status === 204) {
        console.log('   ✅ CORS OPTIONS permitido');
      } else {
        console.log('   ❌ CORS OPTIONS bloqueado');
      }

    } catch (error) {
      console.log('   ❌ Error en OPTIONS:', error.message);
    }

    // 3. Probar login desde origen de producción
    console.log('\n3. Probando login con Origin de producción...');
    
    try {
      const prodOriginResponse = await new Promise((resolve, reject) => {
        const loginData = JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        });
        
        const req = http.request('http://192.168.1.75:3000/api/auth/login', {
          method: 'POST',
          headers: {
            'Origin': 'https://formbuilderf.hantermetals.com',
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(loginData)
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
        req.write(loginData);
        req.end();
      });

      console.log('   Status:', prodOriginResponse.status);
      console.log('   Headers:', JSON.stringify(prodOriginResponse.headers, null, 2));
      console.log('   Data:', JSON.stringify(prodOriginResponse.data, null, 2));

      if (prodOriginResponse.status === 200) {
        console.log('   ✅ Login con Origin de producción funciona');
      } else {
        console.log('   ❌ Login con Origin de producción falla');
        console.log('   Error específico:', prodOriginResponse.data);
      }

    } catch (error) {
      console.log('   ❌ Error en login con Origin:', error.message);
    }

    // 4. Verificar configuración CORS del servidor
    console.log('\n4. Verificando configuración CORS del servidor...');
    console.log('   El frontend está intentando conectar a:');
    console.log('     URL: https://formbuilderb.hantermetals.com/api/auth/login');
    console.log('     Origin: https://formbuilderf.hantermetals.com');
    console.log('   Pero el backend está en:');
    console.log('     URL: http://192.168.1.75:3000');
    console.log('   Esto puede causar problemas de CORS o redirección');

    console.log('\n🎯 Diagnóstico:');
    console.log('   1. El backend funciona localmente');
    console.log('   2. El frontend está configurado para producción');
    console.log('   3. Puede haber un problema de red o firewall');
    console.log('   4. Revisar que el frontend esté apuntando a la URL correcta');

  } catch (error) {
    console.error('\n❌ Error general:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugCORSError();
