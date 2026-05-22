// scratch/test-solicitar-pago-direct.js
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const knex = require('../db/knex');
const empresaController = require('../controllers/empresaController');
const fs = require('fs');
const path = require('path');

function createMockRes() {
  let statusVal = 200;
  let jsonVal = null;
  const res = {
    status: function(code) {
      statusVal = code;
      return this;
    },
    json: function(data) {
      jsonVal = data;
      return this;
    },
    statusCode: () => statusVal,
    getData: () => jsonVal
  };
  return res;
}

async function run() {
  console.log('🚀 INICIANDO PRUEBA DIRECTA DE SOLICITUD DE PAGO (GERENTE)...');
  
  // 1. Obtener el gerente y la empresa desde Postgres
  const gerente = await knex('users').where({ email: 'gerente@demo-empresa.com' }).first();
  if (!gerente) {
    console.error('❌ Usuario gerente@demo-empresa.com no encontrado.');
    process.exit(1);
  }
  
  console.log(`👤 Gerente cargado: ID=${gerente.id}, EmpresaID=${gerente.empresa_id}`);

  try {
    // ----------------------------------------------------
    // PRUEBA: Solicitar Pago directamente en el controlador
    // ----------------------------------------------------
    console.log('\n--- PRUEBA: Solicitar Pago (solicitarPago) ---');
    
    // Ruta simulada del comprobante subido por Multer
    // Usando el nuevo formato segmentado por empresa y usuario: uploads/[id_empresa]/[id_usuario]/comprobantes/[archivo]
    const mockFilePath = path.join(__dirname, '..', 'uploads', gerente.empresa_id.toString(), gerente.id.toString(), 'comprobantes', 'test-pago-comprobante.pdf');
    fs.mkdirSync(path.dirname(mockFilePath), { recursive: true });
    fs.writeFileSync(mockFilePath, 'fake pdf content');
    
    const req = {
      user: {
        id: gerente.id,
        _id: gerente.id,
        rol: gerente.rol,
        empresa_id: gerente.empresa_id,
        empresaId: gerente.empresa_id
      },
      body: {
        planId: 19, // Profesional
        monto: 29.00,
        metodoPago: 'transferencia',
        periodo: 'mensual',
        referenciaBancaria: 'REF-DIRECT-TEST-999',
        notes: 'Prueba directa de pago segmentado'
      },
      file: {
        path: mockFilePath,
        fieldname: 'comprobante',
        originalname: 'comprobante.pdf',
        mimetype: 'application/pdf'
      }
    };
    
    const res = createMockRes();
    
    await empresaController.solicitarPago(req, res);
    
    console.log(`Status code: ${res.statusCode()}`);
    const dataResponse = res.getData();
    console.log('Response data:', JSON.stringify(dataResponse, null, 2));
    
    if (res.statusCode() !== 201 || !dataResponse.exito) {
      if (fs.existsSync(mockFilePath)) fs.unlinkSync(mockFilePath);
      throw new Error('PRUEBA FALLIDA: Status no es 201 o exito es falso');
    }
    
    // Verificar en la BD directamente
    const pagoDb = await knex('pagos').where({ id: dataResponse.data.pagoId }).first();
    console.log('🔍 Verificación directa en BD PostgreSQL:');
    console.log(`   ID Pago: ${pagoDb.id}`);
    console.log(`   Empresa ID en pago: "${pagoDb.empresa_id}"`);
    console.log(`   Ruta Guardada en BD: "${pagoDb.comprobante_url}"`);
    console.log(`   Esperada relativa: "uploads/${gerente.empresa_id}/${gerente.id}/comprobantes/test-pago-comprobante.pdf"`);
    
    if (pagoDb.comprobante_url !== `uploads/${gerente.empresa_id}/${gerente.id}/comprobantes/test-pago-comprobante.pdf`) {
      if (fs.existsSync(mockFilePath)) fs.unlinkSync(mockFilePath);
      throw new Error('PRUEBA FALLIDA: Ruta del comprobante no coincide con la esperada');
    }
    
    // Limpiar el registro insertado para no contaminar la BD
    await knex('pagos').where({ id: pagoDb.id }).del();
    console.log('🧹 Registro de pago temporal eliminado de la base de datos.');
    
    // Limpiar archivo simulado
    if (fs.existsSync(mockFilePath)) fs.unlinkSync(mockFilePath);
    console.log('✅ PRUEBA DE SOLICITUD DE PAGO COMPLETADA CON ÉXITO');
    
  } catch (error) {
    console.error('\n❌ ERROR DURANTE LA PRUEBA:', error.message);
  } finally {
    await knex.destroy();
    console.log('🏁 Prueba finalizada.');
  }
}

run().catch(console.error);
