// scripts/migrate-pagos-only.js - Script solo para migrar pagos
require('dotenv').config();
const mongoose = require('mongoose');
const db = require('../db/knex');

const PagoMongo = require('../models/Pago');

async function connectMongo() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI no está definida');
  }
  await mongoose.connect(mongoUri);
  console.log('✅ MongoDB conectado');
}

async function migrarPagos() {
  console.log('\n🔄 Migrando pagos...');
  const pagos = await PagoMongo.find();
  let migrados = 0;
  let errores = 0;
  
  for (const pago of pagos) {
    try {
      // Verificar si ya existe en PostgreSQL
      const existe = await db('pagos')
        .where({ 
          empresa_id: pago.empresaId,
          created_at: pago.createdAt 
        })
        .first();
      
      if (existe) {
        console.log(`  ⚠️  Pago ya existe, saltando`);
        continue;
      }

      // Buscar plan_id en PostgreSQL
      let planId = null;
      if (pago.planId) {
        const plan = await db('planes').where({ nombre: pago.planId.toString() }).first();
        if (plan) planId = plan.id;
      }

      // Buscar revisado_por en PostgreSQL
      let revisadoPorId = null;
      if (pago.revisadoPor) {
        const user = await db('users').where({ email: pago.revisadoPor.toString() }).first();
        if (user) revisadoPorId = user.id;
      }

      await db('pagos').insert({
        empresa_id: pago.empresaId,
        plan_id: planId,
        revisado_por: revisadoPorId,
        metodo: pago.metodo || 'transferencia',
        monto: pago.monto || 0,
        moneda: pago.moneda || 'USD',
        periodo: ['mensual', 'anual', 'trimestral', 'semestral'].includes(pago.periodo) ? pago.periodo : 'mensual',
        referencia_externa: pago.referenciaExterna || null,
        comprobante_url: pago.comprobanteUrl || null,
        notas: pago.notas || null,
        status: pago.status || 'pendiente',
        motivo_rechazo: pago.motivoRechazo || null,
        fecha_peticion: pago.fechaPeticion || new Date(),
        fecha_revision: pago.fechaRevision || null,
        fecha_expiracion: pago.fechaExpiracion || null,
        metadata: JSON.stringify(pago.metadata || {}),
        datos_transaccion: JSON.stringify(pago.datosTransaccion || {}),
        created_at: pago.createdAt,
        updated_at: pago.updatedAt
      });
      migrados++;
      console.log(`  ✅ Pago migrado: ${pago.empresaId} - ${pago.monto || 0} ${pago.moneda || 'USD'}`);
    } catch (error) {
      console.error(`  ❌ Error:`, error.message);
      errores++;
    }
  }
  
  console.log(`\n✅ ${migrados}/${pagos.length} pagos migrados (${errores} errores)`);
}

async function main() {
  console.log('🚀 MIGRACIÓN SOLO PAGOS\n');
  
  try {
    await connectMongo();
    await db.raw('SELECT 1');
    console.log('✅ PostgreSQL conectado\n');
    
    await migrarPagos();
    
  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    await db.destroy();
    console.log('\n👋 Conexiones cerradas');
  }
}

main();
