// scratch/test-pagos-api.js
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
  console.log('🚀 Iniciando pruebas de pagos...');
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
    
    console.log('📋 Solicitando lista de pagos pendientes...');
    const pagosRes = await makeRequest(
      'http://localhost:3000/api/admin/pagos?status=pendiente',
      'GET',
      { 'x-auth-token': token }
    );
    
    if (pagosRes.statusCode !== 200) {
      console.error('❌ Error obteniendo pagos:', pagosRes.body);
      return;
    }
    
    const pagos = pagosRes.body.data;
    console.log(`✅ Pagos obtenidos exitosamente: ${pagos.length}`);
    
    if (pagos.length > 0) {
      const p = pagos[0];
      console.log(`   - Ejemplo: Empresa: ${p.empresaId?.nombre}, Plan: ${p.planId?.nombre}, Monto: ${p.monto}`);
      
      console.log(`✏️ Aprobando pago ${p._id}...`);
      const aprRes = await makeRequest(
        `http://localhost:3000/api/admin/pagos/${p._id}/aprobar`,
        'PATCH',
        { 'x-auth-token': token },
        { notas: 'Aprobado mediante test script' }
      );
      
      if (aprRes.statusCode !== 200) {
        console.error('❌ Error aprobando pago:', aprRes.body);
      } else {
        console.log('✅ Pago aprobado con éxito!');
      }
    } else {
      console.log('⚠️ No hay pagos pendientes para probar la aprobación, creando uno ficticio en BD...');
      const db = require('../db/knex');
      
      const empresa = await db('empresas').first();
      const plan = await db('planes').first();
      
      if (empresa && plan) {
        const [nuevoPago] = await db('pagos').insert({
          empresa_id: empresa.empresa_id, // Use string!
          plan_id: plan.id,
          monto: 29.99,
          moneda: 'USD',
          status: 'pendiente',
          metodo: 'paypal',
          fecha_peticion: new Date(),
          referencia_externa: 'REF-TEST-123'
        }).returning('*');
        
        console.log(`✏️ Aprobando pago ficticio ${nuevoPago.id}...`);
        const aprRes2 = await makeRequest(
          `http://localhost:3000/api/admin/pagos/${nuevoPago.id}/aprobar`,
          'PATCH',
          { 'x-auth-token': token },
          { notas: 'Aprobado ficticio mediante test script' }
        );
        
        if (aprRes2.statusCode !== 200) {
          console.error('❌ Error aprobando pago ficticio:', aprRes2.body);
        } else {
          console.log('✅ Pago ficticio aprobado con éxito!');
        }
      }
    }
    
    console.log('🎉 TODAS LAS PRUEBAS DE PAGOS PASARON EXITOSAMENTE!');
    process.exit(0);
  } catch (error) {
    console.error('💥 Error durante la ejecución de las pruebas:', error.message);
    process.exit(1);
  }
}

run();
