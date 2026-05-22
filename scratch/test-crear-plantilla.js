// scratch/test-crear-plantilla.js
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
  console.log('🚀 Iniciando pruebas de creación de plantilla...');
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
    
    console.log('➕ Creando plantilla...');
    const createRes = await makeRequest(
      'http://localhost:3000/api/formularios',
      'POST',
      { 'x-auth-token': token },
      {
        titulo: 'Plantilla Test ' + Date.now(),
        descripcion: 'Plantilla de prueba',
        categoria: 'Seguridad',
        esPlantilla: true,
        campos: [
          {
            id: 'campo_123',
            label: 'Nombre completo',
            tipo: 'texto_corto',
            requerido: true
          }
        ]
      }
    );
    
    if (createRes.statusCode !== 201) {
      console.error('❌ Error creando plantilla:', createRes.statusCode, createRes.body);
    } else {
      console.log('✅ Plantilla creada exitosamente:', createRes.body.data.titulo);
    }
    
  } catch (error) {
    console.error('💥 Error durante la ejecución de las pruebas:', error.message);
  }
}

run();
