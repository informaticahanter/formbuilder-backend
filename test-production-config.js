/**
 * Test de configuración de producción
 */

require('dotenv').config();
const http = require('http');

async function testProductionConfig() {
  try {
    console.log('🌐 Test de configuración de producción...\n');

    // 1. Probar backend con nueva IP
    console.log('1. Probando backend con IP 192.168.1.75...');
    
    try {
      const backendResponse = await new Promise((resolve, reject) => {
        const req = http.request('http://192.168.1.75:3000/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(JSON.stringify({
              email: 'super@sistema.com',
              password: 'admin123'
            }))
          },
          timeout: 5000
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
        req.write(JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        }));
        req.end();
      });

      console.log('   Status:', backendResponse.status);
      if (backendResponse.status === 200) {
        console.log('   ✅ Backend accesible en producción');
      } else {
        console.log('   ❌ Backend no accesible');
        console.log('   Error:', JSON.stringify(backendResponse.data, null, 2));
      }
    } catch (error) {
      console.log('   ❌ Error conectando al backend:', error.message);
    }

    // 2. Verificar configuración actual
    console.log('\n2. Configuración actual:');
    console.log('   Backend URL:', process.env.VITE_API_URL || 'http://192.168.1.75:3000');
    console.log('   Frontend URL:', process.env.VITE_PUBLIC_URL || 'https://formbuilderf.hantermetals.com');
    console.log('   Database URL:', process.env.DATABASE_URL);
    console.log('   Port:', process.env.PORT);

    // 3. Probar frontend (si está corriendo)
    console.log('\n3. Verificando frontend...');
    
    try {
      const frontendResponse = await new Promise((resolve, reject) => {
        const req = http.request('http://192.168.1.75:5174', {
          method: 'GET',
          timeout: 5000
        }, function(res) {
          resolve({ status: res.statusCode });
        });
        
        req.on('error', reject);
        req.end();
      });

      if (frontendResponse.status === 200) {
        console.log('   ✅ Frontend accesible en producción');
      } else {
        console.log('   ⚠️ Frontend no accesible (puede estar corriendo en otro puerto)');
      }
    } catch (error) {
      console.log('   ⚠️ No se pudo verificar frontend:', error.message);
    }

    console.log('\n🎉 Configuración de producción completada');
    console.log('\n📋 URLs de producción:');
    console.log('   Frontend: https://formbuilderf.hantermetals.com');
    console.log('   Backend API: http://192.168.1.75:3000');
    console.log('   Base de datos: PostgreSQL en 192.168.1.75:5432');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testProductionConfig();
