// scratch/test-planes-api.js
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
  console.log('🚀 Iniciando pruebas de planes...');
  try {
    console.log('🔐 Probando login con super@sistema.com...');
    const loginRes = await makeRequest(
      'http://localhost:3000/api/auth/login',
      'POST',
      {},
      { email: 'super@sistema.com', password: 'admin123' }
    );
    
    if (loginRes.statusCode !== 200) {
      console.error('❌ Error de login:', loginRes.body);
      return;
    }
    
    const token = loginRes.body.token;
    
    console.log('📋 Solicitando lista de planes...');
    const planesRes = await makeRequest(
      'http://localhost:3000/api/admin/planes',
      'GET',
      { 'x-auth-token': token }
    );
    
    if (planesRes.statusCode !== 200) {
      console.error('❌ Error obteniendo planes:', planesRes.body);
      return;
    }
    
    const hasUnderscoreId = planesRes.body.data.every(e => e._id !== undefined);
    console.log('✅ Planes obtenidos:', planesRes.body.data.length);
    console.log('   - ¿Todos tienen _id?', hasUnderscoreId ? 'SÍ' : 'NO');
    
    console.log('➕ Creando nuevo plan...');
    const createRes = await makeRequest(
      'http://localhost:3000/api/admin/planes',
      'POST',
      { 'x-auth-token': token },
      {
        nombre: 'Plan de Prueba ' + Date.now(),
        precioMensual: 49.99,
        descripcion: 'Plan de prueba dinámico',
        limites: { usuarios: 5, formularios: 50, storage: 100, respuestas: 500 }
      }
    );
    
    if (createRes.statusCode !== 201) {
      console.error('❌ Error creando plan:', createRes.body);
      return;
    }
    
    console.log('✅ Plan creado:', createRes.body.data.nombre);
    const newPlanId = createRes.body.data.id;
    
    console.log('✏️ Actualizando plan...');
    const updateRes = await makeRequest(
      `http://localhost:3000/api/admin/planes/${newPlanId}`,
      'PUT',
      { 'x-auth-token': token },
      {
        precioMensual: 59.99,
        limites: { usuarios: 10, formularios: 100, storage: 500, respuestas: 1000 }
      }
    );
    
    if (updateRes.statusCode !== 200) {
      console.error('❌ Error actualizando plan:', updateRes.body);
      return;
    }
    
    console.log('✅ Plan actualizado, precio mensual:', updateRes.body.data.precio_mensual);
    
    console.log('🔄 Toggling plan status...');
    const toggleRes = await makeRequest(
      `http://localhost:3000/api/admin/planes/${newPlanId}/toggle`,
      'PATCH',
      { 'x-auth-token': token }
    );
    
    if (toggleRes.statusCode !== 200) {
      console.error('❌ Error toggling plan:', toggleRes.body);
      return;
    }
    
    console.log('✅ Plan toggled, status actual:', toggleRes.body.data.is_active);
    
    console.log('🎉 TODAS LAS PRUEBAS DE PLANES PASARON EXITOSAMENTE!');
  } catch (error) {
    console.error('💥 Error durante la ejecución de las pruebas:', error.message);
  }
}

run();
