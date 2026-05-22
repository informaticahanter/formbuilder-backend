const axios = require('axios');

async function run() {
  try {
    console.log('🧪 Iniciando prueba de listar pagos...');

    // 1. Obtener Token
    const loginRes = await axios.post('http://localhost:3000/api/auth/login', {
      email: 'gerente@demo-empresa.com',
      password: 'admin123'
    });

    const token = loginRes.data.token;

    // 2. Obtener lista de pagos
    console.log('📋 Solicitando /api/empresa/pagos...');
    const response = await axios.get('http://localhost:3000/api/empresa/pagos', {
      headers: {
        'x-auth-token': token
      }
    });

    console.log('✅ Respuesta del servidor:', response.status);
    console.log('Cantidad de registros:', response.data?.data?.length);
    console.log('Detalle del último registro:');
    console.log(JSON.stringify(response.data?.data?.[0], null, 2));

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Detalles:', error.response.status, error.response.data);
    }
  }
}

run();
