/**
 * Debug completo del login con el controller real
 */

require('dotenv').config();
const http = require('http');

async function debugFullLogin() {
  try {
    console.log('🔍 Debug completo del login...\n');

    const email = 'gerente@demo-empresa.com';
    const password = 'admin123';

    // 1. Probar login endpoint con más detalle
    const loginData = JSON.stringify({ email, password });
    
    console.log('Enviando request a http://localhost:3000/api/auth/login');
    console.log('Data:', loginData);
    
    const loginResponse = await new Promise((resolve, reject) => {
      const req = http.request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(loginData)
        }
      }, function(res) {
        console.log('Response status:', res.statusCode);
        console.log('Response headers:', res.headers);
        
        let data = '';
        res.on('data', function(chunk) { 
          data += chunk; 
          console.log('Chunk recibido:', chunk.toString().substring(0, 100) + '...');
        });
        
        res.on('end', function() {
          try {
            const parsed = JSON.parse(data);
            console.log('Response parseado:', JSON.stringify(parsed, null, 2));
            resolve({ status: res.statusCode, data: parsed });
          } catch (e) {
            console.log('Error parseando JSON:', e.message);
            console.log('Data cruda:', data);
            resolve({ status: res.statusCode, data: data });
          }
        });
        
        res.on('error', function(err) {
          console.log('Error en response:', err);
          reject(err);
        });
      });
      
      req.on('error', reject);
      req.on('timeout', function() {
        console.log('Request timeout');
        req.destroy();
        reject(new Error('Request timeout'));
      });
      
      req.setTimeout(10000); // 10 segundos timeout
      
      req.write(loginData);
      req.end();
      
      console.log('Request enviado');
    });

    console.log('\n✅ Login response final:');
    console.log('Status:', loginResponse.status);
    console.log('Data:', JSON.stringify(loginResponse.data, null, 2));

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugFullLogin();
