// scratch/test-superadmin-api.js
const http = require('http');

const makeRequest = (url, method, headers = {}, body = null) => {
  return new Promise((resolve, reject) => {
    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };
    
    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data
          });
        }
      });
    });

    req.on('error', (e) => {
      reject(e);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
};

async function run() {
  console.log('🚀 Iniciando pruebas del backend...');
  try {
    // 1. Intentar hacer Login
    console.log('🔐 Probando login con super@sistema.com...');
    const loginRes = await makeRequest(
      'http://localhost:3000/api/auth/login',
      'POST',
      {},
      { email: 'super@sistema.com', password: 'admin123' }
    );
    
    console.log('   - Código de estado:', loginRes.statusCode);
    if (loginRes.statusCode !== 200) {
      console.error('❌ Error de login:', loginRes.body);
      return;
    }
    
    console.log('✅ Login exitoso!');
    const token = loginRes.body.token;
    console.log('Token obtenido:', token.substring(0, 20) + '...');
    
    // 2. Probando /api/admin/metrics
    console.log('📊 Solicitando métricas del dashboard de SuperAdmin...');
    const metricsRes = await makeRequest(
      'http://localhost:3000/api/admin/metrics',
      'GET',
      { 'x-auth-token': token }
    );
    
    console.log('   - Código de estado:', metricsRes.statusCode);
    if (metricsRes.statusCode !== 200) {
      console.error('❌ Error de métricas:', metricsRes.body);
      return;
    }
    console.log('✅ Métricas obtenidas con éxito!');
    
    // 3. Crear una nueva empresa (POST /api/admin/empresas)
    const uniqueId = `test-${Date.now()}`;
    console.log(`🏢 Creando nueva empresa con ID único: ${uniqueId}...`);
    const crearRes = await makeRequest(
      'http://localhost:3000/api/admin/empresas',
      'POST',
      { 'x-auth-token': token },
      {
        nombre: `Empresa de Prueba ${uniqueId}`,
        empresaId: uniqueId,
        email: `${uniqueId}@prueba.com`,
        password: 'GerentePass123!',
        planId: '2', // Plan Profesional
        contactoNombre: 'Admin de Prueba'
      }
    );
    
    console.log('   - Código de estado:', crearRes.statusCode);
    if (crearRes.statusCode !== 201) {
      console.error('❌ Error al crear empresa:', crearRes.body);
      return;
    }
    console.log('✅ Empresa y Gerente creados exitosamente!');
    
    const createdId = crearRes.body.data.empresa.id;
    
    // 4. Probar PATCH /api/admin/empresas/:id/suspender
    console.log(`⛔ Suspendiendo empresa con ID: ${createdId}...`);
    const suspendRes = await makeRequest(
      `http://localhost:3000/api/admin/empresas/${createdId}/suspender`,
      'PATCH',
      { 'x-auth-token': token },
      { reason: 'Prueba de suspension automatica' }
    );
    
    console.log('   - Código de estado:', suspendRes.statusCode);
    if (suspendRes.statusCode !== 200) {
      console.error('❌ Error al suspender empresa:', suspendRes.body);
      return;
    }
    console.log('✅ Empresa suspendida exitosamente!');
    console.log('Estado de la empresa suspendida:', suspendRes.body.data.status);
    
    // 5. Probar PATCH /api/admin/empresas/:id/activar
    console.log(`💚 Activando empresa con ID: ${createdId}...`);
    const activarRes = await makeRequest(
      `http://localhost:3000/api/admin/empresas/${createdId}/activar`,
      'PATCH',
      { 'x-auth-token': token }
    );
    
    console.log('   - Código de estado:', activarRes.statusCode);
    if (activarRes.statusCode !== 200) {
      console.error('❌ Error al activar empresa:', activarRes.body);
      return;
    }
    console.log('✅ Empresa activada exitosamente!');
    console.log('Estado de la empresa activada:', activarRes.body.data.status);
    
    // 6. Probando /api/admin/empresas
    console.log('🏢 Solicitando lista de empresas...');
    const empresasRes = await makeRequest(
      'http://localhost:3000/api/admin/empresas',
      'GET',
      { 'x-auth-token': token }
    );
    
    console.log('   - Código de estado:', empresasRes.statusCode);
    if (empresasRes.statusCode !== 200) {
      console.error('❌ Error de empresas:', empresasRes.body);
      return;
    }
    console.log('✅ Lista de empresas obtenida con éxito! Total:', empresasRes.body.data.length);
    
    // Verificar que un elemento contenga _id
    const hasUnderscoreId = empresasRes.body.data.every(e => e._id !== undefined);
    console.log('   - ¿Todos los elementos contienen _id?', hasUnderscoreId ? 'SÍ' : 'NO');
    
    console.log('🎉 TODAS LAS PRUEBAS DE SUPERADMIN DASHBOARD & EMPRESAS API PASARON EXITOSAMENTE!');
  } catch (error) {
    console.error('💥 Error durante la ejecución de las pruebas:', error.message);
  }
}

run();
