// scripts/migrate-from-mongo.js - Script para migrar datos de MongoDB a PostgreSQL
require('dotenv').config();
const mongoose = require('mongoose');
const db = require('../db/knex');

// Modelos MongoDB (origen)
const UserMongo = require('../models/User');
const EmpresaMongo = require('../models/Empresa');
const FormularioMongo = require('../models/Formulario');
const RespuestaMongo = require('../models/Respuesta');
const PlanMongo = require('../models/Plan');
const PagoMongo = require('../models/Pago');
const GrupoMongo = require('../models/Grupo');
const CuponMongo = require('../models/Cupon');

// Estadísticas
const stats = {
  empresas: { total: 0, migradas: 0, errores: 0 },
  users: { total: 0, migrados: 0, errores: 0 },
  planes: { total: 0, migrados: 0, errores: 0 },
  formularios: { total: 0, migrados: 0, errores: 0 },
  respuestas: { total: 0, migradas: 0, errores: 0 },
  pagos: { total: 0, migrados: 0, errores: 0 },
  grupos: { total: 0, migrados: 0, errores: 0 },
  cupones: { total: 0, migrados: 0, errores: 0 }
};

async function connectMongo() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI no está definida en las variables de entorno');
  }
  await mongoose.connect(mongoUri);
  console.log('✅ MongoDB conectado');
}

async function migrarEmpresas() {
  console.log('\n🔄 Migrando empresas...');
  const empresas = await EmpresaMongo.find();
  stats.empresas.total = empresas.length;
  
  for (const emp of empresas) {
    try {
      const existe = await db('empresas').where({ empresa_id: emp.empresaId }).first();
      if (existe) {
        console.log(`  ⚠️  Empresa ${emp.empresaId} ya existe, saltando`);
        continue;
      }

      await db('empresas').insert({
        empresa_id: emp.empresaId,
        nombre: emp.nombre,
        slug: emp.slug,
        email: emp.email,
        password: emp.password,
        status: emp.status,
        motivo_suspension: emp.motivoSuspension,
        demo_expira: emp.demoExpira,
        plan_config: JSON.stringify(emp.plan || emp.configuracionPlan || {}),
        usados: JSON.stringify(emp.usados || { storage: 0, usuarios: 0, formularios: 0, respuestas: 0, grupos: 0 }),
        branding: JSON.stringify(emp.branding || emp.configuracion || {}),
        contacto: JSON.stringify(emp.contacto || {}),
        configuracion: JSON.stringify(emp.configuracion || {}),
        metadata: JSON.stringify(emp.metadata || {}),
        ultimo_acceso: emp.ultimoAcceso,
        ultimo_pago: emp.ultimoPago,
        created_at: emp.createdAt,
        updated_at: emp.updatedAt
      });
      stats.empresas.migradas++;
    } catch (error) {
      console.error(`  ❌ Error migrando empresa ${emp.empresaId}:`, error.message);
      stats.empresas.errores++;
    }
  }
  console.log(`✅ ${stats.empresas.migradas}/${stats.empresas.total} empresas migradas (${stats.empresas.errores} errores)`);
}

async function migrarUsers() {
  console.log('\n🔄 Migrando usuarios...');
  const users = await UserMongo.find();
  stats.users.total = users.length;
  
  for (const user of users) {
    try {
      const existe = await db('users').where({ email: user.email }).first();
      if (existe) {
        console.log(`  ⚠️  Usuario ${user.email} ya existe, saltando`);
        continue;
      }

      await db('users').insert({
        empresa_id: user.empresaId,
        email: user.email,
        password: user.password,
        nombre: user.nombre,
        telefono: user.telefono,
        foto_url: user.foto,
        rol: user.rol,
        is_active: user.isActive !== false,
        email_verificado: user.emailVerificado || false,
        ultimo_acceso: user.ultimoAcceso,
        permisos: JSON.stringify(user.permisos || []),
        metadata: JSON.stringify(user.metadata || {}),
        created_at: user.createdAt,
        updated_at: user.updatedAt
      });
      stats.users.migrados++;
    } catch (error) {
      console.error(`  ❌ Error migrando usuario ${user.email}:`, error.message);
      stats.users.errores++;
    }
  }
  console.log(`✅ ${stats.users.migrados}/${stats.users.total} usuarios migrados (${stats.users.errores} errores)`);
}

async function migrarPlanes() {
  console.log('\n🔄 Migrando planes...');
  const planes = await PlanMongo.find();
  stats.planes.total = planes.length;
  
  for (const plan of planes) {
    try {
      const existe = await db('planes').where({ slug: plan.slug }).first();
      if (existe) {
        console.log(`  ⚠️  Plan ${plan.slug} ya existe, saltando`);
        continue;
      }

      await db('planes').insert({
        nombre: plan.nombre,
        slug: plan.slug,
        descripcion: plan.descripcion,
        precio_mensual: plan.precioMensual || plan.precio?.mensual || 0,
        precio_anual: plan.precioAnual || plan.precio?.anual || 0,
        is_active: plan.isActive !== false,
        is_publico: plan.isPublico !== false,
        orden: plan.orden || 0,
        limites: JSON.stringify(plan.limites || {}),
        caracteristicas: JSON.stringify(plan.caracteristicas || []),
        metadata: JSON.stringify(plan.metadata || {}),
        created_at: plan.createdAt,
        updated_at: plan.updatedAt
      });
      stats.planes.migrados++;
    } catch (error) {
      console.error(`  ❌ Error migrando plan ${plan.slug}:`, error.message);
      stats.planes.errores++;
    }
  }
  console.log(`✅ ${stats.planes.migrados}/${stats.planes.total} planes migrados (${stats.planes.errores} errores)`);
}

async function migrarFormularios() {
  console.log('\n🔄 Migrando formularios...');
  const forms = await FormularioMongo.find();
  stats.formularios.total = forms.length;
  
  // Mapa de IDs MongoDB -> PostgreSQL para users
  const userMap = {};
  const users = await db('users').select('id', 'email');
  users.forEach(u => { userMap[u.email] = u.id; });

  for (const form of forms) {
    try {
      // Buscar creado_por en PostgreSQL
      let creadoPorId = null;
      if (form.creadoPor) {
        const creador = await db('users').where({ email: form.creadoPor.toString() }).first();
        if (creador) creadoPorId = creador.id;
      }

      const [nuevoForm] = await db('formularios').insert({
        titulo: form.titulo,
        descripcion: form.descripcion,
        empresa_id: form.empresaId,
        creado_por: creadoPorId,
        campos: JSON.stringify(form.campos || []),
        configuracion: JSON.stringify(form.configuracion || {}),
        metadata: JSON.stringify(form.metadata || {}),
        activo: form.activo !== false,
        es_plantilla: form.esPlantilla === true,
        categoria: form.categoria || null,
        estado: form.estado || 'borrador',
        publicado_en: form.publicadoEn,
        created_at: form.createdAt,
        updated_at: form.updatedAt
      }).returning('id');

      // Guardar mapeo para respuestas
      form._postgresId = nuevoForm.id;
      stats.formularios.migrados++;
    } catch (error) {
      console.error(`  ❌ Error migrando formulario ${form.titulo}:`, error.message);
      stats.formularios.errores++;
    }
  }
  console.log(`✅ ${stats.formularios.migrados}/${stats.formularios.total} formularios migrados (${stats.formularios.errores} errores)`);
  return forms; // Retornar con _postgresId
}

async function migrarRespuestas(batchSize = 500) {
  console.log('\n🔄 Migrando respuestas (en batches)...');
  
  const total = await RespuestaMongo.countDocuments();
  stats.respuestas.total = total;
  console.log(`  Total respuestas en MongoDB: ${total}`);

  let skip = 0;
  let processed = 0;

  while (processed < total) {
    const respuestas = await RespuestaMongo.find()
      .skip(skip)
      .limit(batchSize);

    if (respuestas.length === 0) break;

    const inserts = [];

    for (const resp of respuestas) {
      try {
        // Buscar formulario_id en PostgreSQL
        let formularioId = null;
        if (resp.formularioId) {
          const form = await db('formularios')
            .where({ empresa_id: resp.empresaId })
            .whereRaw('created_at = ?', [resp.createdAt])
            .first();
          if (form) formularioId = form.id;
        }

        // Buscar usuario_id en PostgreSQL
        let usuarioId = null;
        if (resp.usuarioId) {
          const user = await db('users').where({ email: resp.usuarioId.toString() }).first();
          if (user) usuarioId = user.id;
        }

        inserts.push({
          formulario_id: formularioId,
          empresa_id: resp.empresaId,
          usuario_id: usuarioId,
          datos: JSON.stringify(resp.datos || {}),
          archivos: JSON.stringify(resp.archivos || []),
          metadata: JSON.stringify(resp.metadata || {}),
          fecha_envio: resp.fechaEnvio,
          estado: resp.estado || 'completada',
          created_at: resp.createdAt,
          updated_at: resp.updatedAt
        });
      } catch (error) {
        console.error(`  ❌ Error preparando respuesta:`, error.message);
        stats.respuestas.errores++;
      }
    }

    if (inserts.length > 0) {
      try {
        await db.batchInsert('respuestas', inserts, 100);
        stats.respuestas.migradas += inserts.length;
        processed += respuestas.length;
        console.log(`  Batch ${Math.ceil(skip/batchSize) + 1}: ${inserts.length} respuestas migradas (${processed}/${total})`);
      } catch (error) {
        console.error(`  ❌ Error en batch:`, error.message);
        stats.respuestas.errores += inserts.length;
      }
    }

    skip += batchSize;
  }

  console.log(`✅ ${stats.respuestas.migradas}/${stats.respuestas.total} respuestas migradas (${stats.respuestas.errores} errores)`);
}

async function migrarPagos() {
  console.log('\n🔄 Migrando pagos...');
  const pagos = await PagoMongo.find();
  stats.pagos.total = pagos.length;
  
  for (const pago of pagos) {
    try {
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
        metodo: pago.metodo || 'transferencia', // Default si es null
        monto: pago.monto || 0, // Default si es null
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
      stats.pagos.migrados++;
    } catch (error) {
      console.error(`  ❌ Error migrando pago:`, error.message);
      stats.pagos.errores++;
    }
  }
  console.log(`✅ ${stats.pagos.migrados}/${stats.pagos.total} pagos migrados (${stats.pagos.errores} errores)`);
}

async function migrarGrupos() {
  console.log('\n🔄 Migrando grupos...');
  const grupos = await GrupoMongo.find();
  stats.grupos.total = grupos.length;
  
  for (const grupo of grupos) {
    try {
      await db('grupos').insert({
        empresa_id: grupo.empresaId,
        nombre: grupo.nombre,
        descripcion: grupo.descripcion,
        color: grupo.color || '#3B82F6',
        is_active: grupo.isActive !== false,
        miembros: JSON.stringify(grupo.miembros || []),
        permisos: JSON.stringify(grupo.permisos || {}),
        metadata: JSON.stringify(grupo.metadata || {}),
        created_at: grupo.createdAt,
        updated_at: grupo.updatedAt
      });
      stats.grupos.migrados++;
    } catch (error) {
      console.error(`  ❌ Error migrando grupo ${grupo.nombre}:`, error.message);
      stats.grupos.errores++;
    }
  }
  console.log(`✅ ${stats.grupos.migrados}/${stats.grupos.total} grupos migrados (${stats.grupos.errores} errores)`);
}

async function migrarCupones() {
  console.log('\n🔄 Migrando cupones...');
  const cupones = await CuponMongo.find();
  stats.cupones.total = cupones.length;
  
  for (const cupon of cupones) {
    try {
      const existe = await db('cupones').where({ codigo: cupon.codigo }).first();
      if (existe) {
        console.log(`  ⚠️  Cupón ${cupon.codigo} ya existe, saltando`);
        continue;
      }

      await db('cupones').insert({
        codigo: cupon.codigo?.toUpperCase(),
        descripcion: cupon.descripcion,
        tipo: cupon.tipo,
        valor: cupon.valor,
        monto_minimo: cupon.montoMinimo || 0,
        monto_maximo: cupon.montoMaximo,
        usos_maximos: cupon.usosMaximos,
        usos_actuales: cupon.usosActuales || 0,
        usos_por_usuario: cupon.usosPorUsuario || 1,
        valido_desde: cupon.validoDesde,
        valido_hasta: cupon.validoHasta,
        is_active: cupon.isActive !== false,
        planes_aplicables: JSON.stringify(cupon.planesAplicables || []),
        empresas_aplicables: JSON.stringify(cupon.empresasAplicables || []),
        metadata: JSON.stringify(cupon.metadata || {}),
        created_at: cupon.createdAt,
        updated_at: cupon.updatedAt
      });
      stats.cupones.migrados++;
    } catch (error) {
      console.error(`  ❌ Error migrando cupón ${cupon.codigo}:`, error.message);
      stats.cupones.errores++;
    }
  }
  console.log(`✅ ${stats.cupones.migrados}/${stats.cupones.total} cupones migrados (${stats.cupones.errores} errores)`);
}

async function mostrarResumen() {
  console.log('\n📊 RESUMEN DE MIGRACIÓN');
  console.log('═══════════════════════════════════════════════════════');
  console.log(`Empresas:    ${stats.empresas.migradas}/${stats.empresas.total} (${stats.empresas.errores} errores)`);
  console.log(`Usuarios:    ${stats.users.migrados}/${stats.users.total} (${stats.users.errores} errores)`);
  console.log(`Planes:      ${stats.planes.migrados}/${stats.planes.total} (${stats.planes.errores} errores)`);
  console.log(`Formularios: ${stats.formularios.migrados}/${stats.formularios.total} (${stats.formularios.errores} errores)`);
  console.log(`Respuestas:  ${stats.respuestas.migradas}/${stats.respuestas.total} (${stats.respuestas.errores} errores)`);
  console.log(`Pagos:       ${stats.pagos.migrados}/${stats.pagos.total} (${stats.pagos.errores} errores)`);
  console.log(`Grupos:      ${stats.grupos.migrados}/${stats.grupos.total} (${stats.grupos.errores} errores)`);
  console.log(`Cupones:     ${stats.cupones.migrados}/${stats.cupones.total} (${stats.cupones.errores} errores)`);
  console.log('═══════════════════════════════════════════════════════');
  
  const totalErrores = Object.values(stats).reduce((sum, s) => sum + s.errores, 0);
  const totalMigrados = Object.values(stats).reduce((sum, s) => {
    return sum + (s.migradas || s.migrados || 0);
  }, 0);
  
  if (totalErrores === 0) {
    console.log('🎉 MIGRACIÓN COMPLETADA SIN ERRORES');
  } else {
    console.log(`⚠️  MIGRACIÓN COMPLETADA CON ${totalErrores} ERRORES`);
  }
  console.log(`   Total registros migrados: ${totalMigrados}`);
}

async function main() {
  console.log('🚀 INICIANDO MIGRACIÓN MONGODB → POSTGRESQL\n');
  
  try {
    // Conectar a MongoDB
    await connectMongo();
    
    // Verificar conexión PostgreSQL
    await db.raw('SELECT 1');
    console.log('✅ PostgreSQL conectado');
    
    // Migrar en orden (respetando dependencias)
    await migrarEmpresas();
    await migrarUsers();
    await migrarPlanes();
    await migrarFormularios();
    await migrarRespuestas(); // En batches
    await migrarPagos();
    await migrarGrupos();
    await migrarCupones();
    
    // Mostrar resumen
    await mostrarResumen();
    
  } catch (error) {
    console.error('\n❌ ERROR CRÍTICO:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    // Cerrar conexiones
    await mongoose.connection.close();
    await db.destroy();
    console.log('\n👋 Conexiones cerradas');
  }
}

// Ejecutar
main();
