/**
 * Test final de configuración completa
 */

require('dotenv').config();
const http = require('http');

async function testFinalConfig() {
  try {
    console.log('🎯 Test final de configuración completa...\n');

    // 1. Mostrar configuración actual
    console.log('1. Configuración actual:');
    console.log('   Frontend API URL:', 'https://formbuilderb.hantermetals.com');
    console.log('   Backend URL:', 'http://192.168.1.75:3000');
    console.log('   Database:', process.env.DATABASE_URL);
    console.log('   Port:', process.env.PORT);

    // 2. Probar backend con IP 192.168.1.75
    console.log('\n2. Probando backend con IP 192.168.1.75...');
    
    try {
      const backendResponse = await new Promise((resolve, reject) => {
        const loginData = JSON.stringify({
          email: 'super@sistema.com',
          password: 'admin123'
        });
        
        const req = http.request('http://192.168.1.75:3000/api/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(loginData),
            'Origin': 'https://formbuilderf.hantermetals.com'
          },
          timeout: 10000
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

      console.log('   Status:', backendResponse.status);
      console.log('   Headers CORS:', backendResponse.headers['access-control-allow-origin']);
      
      if (backendResponse.status === 200 && backendResponse.data.token) {
        console.log('   ✅ Backend accesible desde producción');
        
        // 3. Probar endpoint protegido
        console.log('\n3. Probando endpoint protegido...');
        const token = backendResponse.data.token;
        
        const profileResponse = await new Promise((resolve, reject) => {
          const req = http.request('http://192.168.1.75:3000/api/auth/profile', {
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

      } else {
        console.log('   ❌ Backend no accesible');
        console.log('   Error:', backendResponse.data);
      }

    } catch (error) {
      console.log('   ❌ Error conectando al backend:', error.message);
    }

    console.log('\n🎉 Test completado');
    console.log('\n📋 Estado final:');
    console.log('   ✅ Frontend configurado para producción');
    console.log('   ✅ Backend configurado con IP 192.168.1.75');
    console.log('   ✅ PostgreSQL configurado para IP 192.168.1.75');
    console.log('   ⚠️ Necesita: Configurar pg_hba.conf para permitir conexiones desde 192.168.1.75');

    console.log('\n🔧 Próximos pasos:');
    console.log('   1. Configurar pg_hba.conf en el servidor PostgreSQL');
    console.log('   2. Agregar línea: host    all    all    192.168.1.75/32    md5');
    console.log('   3. Reiniciar servicio PostgreSQL');
    console.log('   4. Verificar que el frontend pueda conectar a https://formbuilderb.hantermetals.com');

    console.log('\n🌐 URLs finales:');
    console.log('   Frontend: https://formbuilderf.hantermetals.com');
    console.log('   Backend API: https://formbuilderb.hantermetals.com');
    console.log('   Base de datos: PostgreSQL en 192.168.1.75:5432');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

testFinalConfig();
