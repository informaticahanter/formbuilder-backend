/**
 * SEED POSTGRESQL - Datos iniciales para FormBuilder SaaS
 */

const bcrypt = require('bcryptjs');
const db = require('./db/knex');
require('dotenv').config();

async function seedPostgres() {
  try {
    console.log('🌱 Iniciando seed PostgreSQL...');
    
    // Limpiar datos existentes
    await db('cupones').del();
    await db('grupos').del();
    await db('respuestas').del();
    await db('formularios').del();
    await db('pagos').del();
    await db('users').del();
    await db('empresas').del();
    await db('planes').del();
    console.log('🧹 Tablas limpiadas');

    // Crear planes
    const planes = [
      {
        nombre: 'Gratis',
        slug: 'gratis',
        descripcion: 'Plan gratuito para probar',
        precio_mensual: 0,
        precio_anual: 0,
        limites: JSON.stringify({
          usuarios: 2,
          formularios: 3,
          storage: 512, // 0.5GB en MB
          respuestas: 50,
          grupos: 1
        }),
        caracteristicas: JSON.stringify([
          'Hasta 2 usuarios',
          'Hasta 3 formularios',
          'Hasta 50 respuestas',
          '0.5 GB almacenamiento'
        ]),
        is_active: true,
        is_publico: true,
        orden: 1,
        created_at: new Date()
      },
      {
        nombre: 'Profesional',
        slug: 'profesional',
        descripcion: 'Plan para empresas en crecimiento',
        precio_mensual: 29,
        precio_anual: 290,
        limites: JSON.stringify({
          usuarios: 10,
          formularios: 25,
          storage: 5120, // 5GB en MB
          respuestas: 2000,
          grupos: 5
        }),
        caracteristicas: JSON.stringify([
          'Hasta 10 usuarios',
          'Hasta 25 formularios',
          'Hasta 2000 respuestas',
          '5 GB almacenamiento',
          'Soporte prioritario'
        ]),
        is_active: true,
        is_publico: true,
        orden: 2,
        created_at: new Date()
      },
      {
        nombre: 'Empresarial',
        slug: 'empresarial',
        descripcion: 'Plan para grandes organizaciones',
        precio_mensual: 99,
        precio_anual: 990,
        limites: JSON.stringify({
          usuarios: 50,
          formularios: 100,
          storage: 51200, // 50GB en MB
          respuestas: 10000,
          grupos: 20
        }),
        caracteristicas: JSON.stringify([
          'Hasta 50 usuarios',
          'Hasta 100 formularios',
          'Hasta 10000 respuestas',
          '50 GB almacenamiento',
          'Soporte 24/7',
          'API access'
        ]),
        is_active: true,
        is_publico: true,
        orden: 3,
        created_at: new Date()
      }
    ];

    const [planGratis, planProfesional, planEmpresarial] = await db('planes').insert(planes).returning('*');
    console.log('✅ Planes creados');

    // Crear empresa demo
    const empresaData = {
      empresa_id: 'demo-empresa',
      nombre: 'Empresa Demo S.A.',
      slug: 'empresa-demo',
      email: 'admin@demo-empresa.com',
      password: bcrypt.hashSync('admin123', 10),
      status: 'activa',
      plan_config: JSON.stringify({
        id: planProfesional.id,
        nombre: planProfesional.nombre,
        precio: planProfesional.precio_mensual,
        limites: {
          usuarios: 10,
          formularios: 25,
          storage: 5120, // 5GB en MB
          respuestas: 2000,
          grupos: 5
        }
      }),
      usados: JSON.stringify({
        usuarios: 2,
        formularios: 3,
        storage: 125,
        respuestas: 45,
        grupos: 2
      }),
      branding: JSON.stringify({
        nombreApp: 'Demo Forms',
        logoUrl: null,
        colorPrimario: '#3B82F6',
        colorSecundario: '#10B981',
        favicon: null
      }),
      contacto: JSON.stringify({
        emailFacturacion: 'facturacion@demo-empresa.com',
        telefono: '+1234567890',
        direccion: 'Calle Demo 123',
        rfc: 'DEM123456',
        razonSocial: 'Empresa Demo S.A. de C.V.'
      }),
      configuracion: JSON.stringify({
        notificaciones: {
          email: true,
          push: false
        }
      }),
      metadata: JSON.stringify({
        creadoDesde: 'seed',
        version: '1.0'
      }),
      created_at: new Date()
    };

    const [empresa] = await db('empresas').insert(empresaData).returning('*');
    console.log('✅ Empresa demo creada');

    // Crear usuarios
    const usuarios = [
      {
        empresa_id: empresa.id,
        email: 'gerente@demo-empresa.com',
        password: bcrypt.hashSync('admin123', 10),
        nombre: 'Gerente Principal',
        telefono: '+1234567891',
        rol: 'gerente',
        is_active: true,
        email_verificado: true,
        permisos: JSON.stringify(['admin', 'formularios', 'usuarios', 'reportes']),
        metadata: JSON.stringify({ creadoDesde: 'seed' }),
        created_at: new Date()
      },
      {
        empresa_id: empresa.id,
        email: 'juan@demo-empresa.com',
        password: bcrypt.hashSync('admin123', 10),
        nombre: 'Juan Empleado',
        telefono: '+1234567892',
        rol: 'empleado',
        is_active: true,
        email_verificado: true,
        permisos: JSON.stringify(['formularios', 'respuestas']),
        metadata: JSON.stringify({ creadoDesde: 'seed' }),
        created_at: new Date()
      },
      {
        empresa_id: empresa.id,
        email: 'maria@demo-empresa.com',
        password: bcrypt.hashSync('admin123', 10),
        nombre: 'María Analista',
        telefono: '+1234567893',
        rol: 'empleado',
        is_active: true,
        email_verificado: true,
        permisos: JSON.stringify(['formularios', 'respuestas', 'reportes']),
        metadata: JSON.stringify({ creadoDesde: 'seed' }),
        created_at: new Date()
      }
    ];

    const [gerente, empleado1, empleado2] = await db('users').insert(usuarios).returning('*');
    console.log('✅ Usuarios creados');

    // Crear formularios
    const formularios = [
      {
        empresa_id: empresa.id,
        titulo: 'Formulario de Inspección de Seguridad',
        descripcion: 'Evaluación de condiciones de seguridad en el workplace',
        campos: JSON.stringify([
          {
            id: 'campo_001',
            tipo: 'texto_corto',
            label: 'Nombre del Inspector',
            requerido: true,
            placeholder: 'Ingrese su nombre completo'
          },
          {
            id: 'campo_002',
            tipo: 'select',
            label: 'Área Inspeccionada',
            requerido: true,
            opciones: ['Producción', 'Almacén', 'Oficinas', 'Estacionamiento']
          },
          {
            id: 'campo_003',
            tipo: 'checkbox',
            label: 'Elementos de Seguridad Verificados',
            requerido: true,
            opciones: ['Extintores', 'Señalización', 'Salidas de Emergencia', 'Equipo de Protección']
          },
          {
            id: 'campo_004',
            tipo: 'archivo',
            label: 'Evidencia Fotográfica',
            requerido: false,
            acepta: ['jpg', 'jpeg', 'png', 'pdf']
          },
          {
            id: 'campo_005',
            tipo: 'textarea',
            label: 'Observaciones y Recomendaciones',
            requerido: true,
            placeholder: 'Describa cualquier hallazgo o recomendación'
          }
        ]),
        configuracion: JSON.stringify({
          permiteEditar: true,
          requiereAprobacion: false,
          notificarEmail: true,
          autoGuardar: true
        }),
        estado: 'activo',
        activo: true,
        creado_por: gerente.id,
        created_at: new Date()
      },
      {
        empresa_id: empresa.id,
        titulo: 'Evaluación de Desempeño',
        descripcion: 'Formulario mensual de evaluación de empleados',
        campos: JSON.stringify([
          {
            id: 'campo_001',
            tipo: 'texto_corto',
            label: 'Nombre del Empleado',
            requerido: true
          },
          {
            id: 'campo_002',
            tipo: 'radio',
            label: 'Calificación General',
            requerido: true,
            opciones: ['Excelente', 'Bueno', 'Regular', 'Necesita Mejorar']
          },
          {
            id: 'campo_003',
            tipo: 'numero',
            label: 'Puntaje (1-100)',
            requerido: true,
            min: 1,
            max: 100
          },
          {
            id: 'campo_004',
            tipo: 'textarea',
            label: 'Comentarios Adicionales',
            requerido: false
          }
        ]),
        configuracion: JSON.stringify({
          permiteEditar: true,
          requiereAprobacion: true,
          notificarEmail: true
        }),
        estado: 'activo',
        activo: true,
        creado_por: gerente.id,
        created_at: new Date()
      },
      {
        empresa_id: empresa.id,
        titulo: 'Solicitud de Vacaciones',
        descripcion: 'Formulario para solicitar días de vacaciones',
        campos: JSON.stringify([
          {
            id: 'campo_001',
            tipo: 'texto_corto',
            label: 'Nombre del Solicitante',
            requerido: true
          },
          {
            id: 'campo_002',
            tipo: 'fecha',
            label: 'Fecha de Inicio',
            requerido: true
          },
          {
            id: 'campo_003',
            tipo: 'fecha',
            label: 'Fecha de Fin',
            requerido: true
          },
          {
            id: 'campo_004',
            tipo: 'numero',
            label: 'Días Solicitados',
            requerido: true,
            min: 1,
            max: 15
          },
          {
            id: 'campo_005',
            tipo: 'textarea',
            label: 'Motivo de la Solicitud',
            requerido: true
          }
        ]),
        configuracion: JSON.stringify({
          permiteEditar: true,
          requiereAprobacion: true,
          notificarEmail: true
        }),
        estado: 'activo',
        activo: true,
        creado_por: gerente.id,
        created_at: new Date()
      }
    ];

    const [form1, form2, form3] = await db('formularios').insert(formularios).returning('*');
    console.log('✅ Formularios creados');

    // Crear grupos
    const grupos = [
      {
        empresa_id: empresa.id,
        nombre: 'Inspectores de Seguridad',
        descripcion: 'Equipo encargado de inspecciones de seguridad',
        miembros: JSON.stringify([gerente.id, empleado1.id]),
        permisos: JSON.stringify({
          formularios: [form1.id],
          acciones: ['crear_respuesta', 'ver_respuestas']
        }),
        is_active: true,
        color: '#EF4444',
        created_at: new Date()
      },
      {
        empresa_id: empresa.id,
        nombre: 'Evaluadores de Desempeño',
        descripcion: 'Personal autorizado para evaluaciones',
        miembros: JSON.stringify([gerente.id, empleado2.id]),
        permisos: JSON.stringify({
          formularios: [form2.id],
          acciones: ['crear_respuesta', 'ver_respuestas', 'aprobar_respuesta']
        }),
        is_active: true,
        color: '#10B981',
        created_at: new Date()
      }
    ];

    await db('grupos').insert(grupos);
    console.log('✅ Grupos creados');

    // Crear algunas respuestas de ejemplo
    const respuestas = [
      {
        empresa_id: empresa.id,
        formulario_id: form1.id,
        usuario_id: empleado1.id,
        datos: JSON.stringify({
          campo_001: 'Juan Empleado',
          campo_002: 'Producción',
          campo_003: ['Extintores', 'Señalización', 'Salidas de Emergencia'],
          campo_005: 'Todo en orden, solo se requiere reemplazar dos extintores próximos a vencer'
        }),
        archivos: JSON.stringify([]),
        estado: 'completada',
        fecha_envio: new Date(),
        created_at: new Date()
      },
      {
        empresa_id: empresa.id,
        formulario_id: form2.id,
        usuario_id: gerente.id,
        datos: JSON.stringify({
          campo_001: 'Juan Empleado',
          campo_002: 'Bueno',
          campo_003: 85,
          campo_004: 'Buen desempeño general, área de oportunidad en documentación'
        }),
        archivos: JSON.stringify([]),
        estado: 'completada',
        fecha_envio: new Date(),
        created_at: new Date()
      }
    ];

    await db('respuestas').insert(respuestas);
    console.log('✅ Respuestas de ejemplo creadas');

    // Crear cupones de ejemplo
    const cupones = [
      {
        codigo: 'WELCOME20',
        tipo: 'porcentaje',
        valor: 20,
        descripcion: '20% de descuento en primer mes',
        usos_maximos: 100,
        usos_actuales: 0,
        valido_desde: new Date(),
        valido_hasta: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 días
        planes_aplicables: JSON.stringify([planProfesional.id, planEmpresarial.id]),
        is_active: true,
        created_at: new Date()
      },
      {
        codigo: 'DEMO2026',
        tipo: 'monto_fijo',
        valor: 10,
        descripcion: '$10 USD de descuento',
        usos_maximos: 50,
        usos_actuales: 0,
        valido_desde: new Date(),
        valido_hasta: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 días
        planes_aplicables: JSON.stringify([planProfesional.id]),
        is_active: true,
        created_at: new Date()
      }
    ];

    await db('cupones').insert(cupones);
    console.log('✅ Cupones creados');

    console.log('\n🎉 SEED POSTGRESQL COMPLETADO EXITOSAMENTE!');
    console.log('\n📊 Resumen:');
    console.log(`  - Planes: ${planGratis.nombre}, ${planProfesional.nombre}, ${planEmpresarial.nombre}`);
    console.log(`  - Empresa: ${empresa.nombre} (${empresa.empresa_id})`);
    console.log(`  - Usuarios: 3 (gerente, 2 empleados)`);
    console.log(`  - Formularios: 3`);
    console.log(`  - Grupos: 2`);
    console.log(`  - Respuestas: 2`);
    console.log(`  - Cupones: 2`);
    
    console.log('\n🔑 Credenciales de prueba:');
    console.log('  Gerente: gerente@demo-empresa.com / admin123');
    console.log('  Empleado 1: juan@demo-empresa.com / admin123');
    console.log('  Empleado 2: maria@demo-empresa.com / admin123');

  } catch (error) {
    console.error('\n❌ Error en seed:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

seedPostgres();
