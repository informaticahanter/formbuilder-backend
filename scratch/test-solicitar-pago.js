const db = require('../db/knex');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

async function run() {
  try {
    console.log('🧪 Iniciando prueba de integración de subida de comprobantes...');

    // 1. Obtener Token de Autenticación
    const loginRes = await axios.post('http://localhost:3000/api/auth/login', {
      email: 'gerente@demo-empresa.com',
      password: 'admin123'
    });

    const token = loginRes.data.token;
    console.log('🔑 Token obtenido con éxito:', token.substring(0, 20) + '...');

    // 2. Crear un archivo de comprobante de prueba temporal
    const dummyFilePath = path.join(__dirname, 'dummy-comprobante.pdf');
    fs.writeFileSync(dummyFilePath, 'DUMMY PDF CONTENT FOR TESTING');
    console.log('📄 Archivo de comprobante temporal creado:', dummyFilePath);

    // 3. Crear petición FormData (usando axios / FormData estándar de NodeJS)
    // En NodeJS usamos un truco para mandar multipart usando axios o form-data
    const FormData = require('form-data');
    const form = new FormData();
    form.append('planId', 19); // Profesional
    form.append('monto', 29.00);
    form.append('metodoPago', 'transferencia');
    form.append('periodo', 'mensual');
    form.append('referenciaBancaria', 'REF-TEST-AUTO-1001');
    form.append('notasSolicitante', 'Notas de prueba automatizada');
    form.append('comprobante', fs.createReadStream(dummyFilePath));

    console.log('📤 Enviando comprobante a /api/empresa/pago...');
    const response = await axios.post('http://localhost:3000/api/empresa/pago', form, {
      headers: {
        ...form.getHeaders(),
        'x-auth-token': token
      }
    });

    console.log('✅ Respuesta del servidor:', response.status, response.data);

    // 4. Consultar base de datos para confirmar guardado
    const pagos = await db('pagos').where('referencia_externa', 'REF-TEST-AUTO-1001').select('*');
    console.log('🔍 Registros encontrados en tabla "pagos":');
    console.log(JSON.stringify(pagos, null, 2));

    if (pagos.length > 0) {
      console.log('🎉 ¡PRUEBA EXITOSA! El pago fue insertado en PostgreSQL de forma correcta con ID:', pagos[0].id);
    } else {
      console.log('❌ Error: El pago no fue encontrado en la base de datos.');
    }

    // 5. Eliminar archivo de prueba temporal
    fs.unlinkSync(dummyFilePath);
    console.log('🧹 Limpieza de archivos temporales completada.');

  } catch (error) {
    console.error('❌ Error en la prueba:', error.message);
    if (error.response) {
      console.error('Detalles del error del servidor:', error.response.status, error.response.data);
    }
  } finally {
    await db.destroy();
  }
}

run();
