require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/adminController.js - Controlador SuperAdmin para SaaS
// VERSIÓN POSTGRES PURA - Migración Completa
const Empresa = require('../models-pg/Empresa');
const Plan = require('../models-pg/Plan');
const Pago = require('../models-pg/Pago');
const User = require('../models-pg/User');
const Cupon = require('../models-pg/Cupon');

function getModels() {
  return {
    Empresa,
    Plan,
    Pago,
    User,
    Cupon,
    isPostgres: true
  };
}

/**
 * GET /api/admin/metrics
 * Dashboard metrics para SuperAdmin
 * MRR, Total empresas, uso de almacenamiento global
 */
exports.getMetrics = async (req, res) => {
  try {
    const ahora = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const inicioAnio = new Date(ahora.getFullYear(), 0, 1);
    
    // PostgreSQL models only
    
    // Pipeline de agregación para métricas
    const [metricasGenerales, ingresosPorMes, empresasPorPlan, empresasPorStatus, almacenamientoGlobal] = await Promise.all([
      // Métricas generales
      isPostgres 
        ? await Empresa.getMetrics() 
        : Empresa.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: null,
            totalEmpresas: { $sum: 1 },
            empresasActivas: {
              $sum: { $cond: [{ $eq: ['$status', 'activo'] }, 1, 0] }
            },
            empresasDemo: {
              $sum: { $cond: [{ $eq: ['$status', 'demo'] }, 1, 0] }
            },
            empresasSuspendidas: {
              $sum: { $cond: [{ $eq: ['$status', 'suspendido'] }, 1, 0] }
            },
            empresasPendiente: {
              $sum: { $cond: [{ $eq: ['$status', 'pendiente_pago'] }, 1, 0] }
            },
            totalAlmacenamiento: { $sum: '$configuracionPlan.usadoGB' }
          }
        }
      ]),
      
      // Ingresos por mes (últimos 12 meses)
      isPostgres
        ? await Pago.getIngresosPorMes()
        : Pago.aggregate([
        {
          $match: {
            status: 'aprobado',
            fechaAprobacion: { $gte: new Date(ahora.getFullYear() - 1, ahora.getMonth(), 1) }
          }
        },
        {
          $group: {
            _id: {
              year: { $year: '$fechaAprobacion' },
              month: { $month: '$fechaAprobacion' }
            },
            total: { $sum: '$monto' },
            cantidad: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } }
      ]),
      
      // Empresas por plan
      isPostgres
        ? await Empresa.getEmpresasPorPlan()
        : Empresa.aggregate([
        { $match: { isDeleted: false } },
        {
          $lookup: {
            from: 'plans',
            localField: 'configuracionPlan.planId',
            foreignField: '_id',
            as: 'plan'
          }
        },
        { $unwind: '$plan' },
        {
          $group: {
            _id: '$plan.nombre',
            cantidad: { $sum: 1 },
            ingresosMensuales: { $sum: '$plan.precioMensual' }
          }
        }
      ]),
      
      // Empresas por status
      isPostgres
        ? await Empresa.getEmpresasPorStatus()
        : Empresa.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: '$status',
            cantidad: { $sum: 1 }
          }
        }
      ]),
      
      // Almacenamiento global
      isPostgres
        ? await Empresa.getAlmacenamientoGlobal()
        : Empresa.aggregate([
        { $match: { isDeleted: false } },
        {
          $group: {
            _id: null,
            totalUsado: { $sum: '$configuracionPlan.usadoGB' },
            promedioPorEmpresa: { $avg: '$configuracionPlan.usadoGB' },
            maxUsado: { $max: '$configuracionPlan.usadoGB' }
          }
        }
      ])
    ]);
    
    // Calcular MRR (Monthly Recurring Revenue)
    const mrr = isPostgres
      ? await Pago.getMRR()
      : Pago.aggregate([
      {
        $match: {
          status: 'aprobado',
          fechaAprobacion: { $gte: inicioMes }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$monto' }
        }
      }
    ]);
    
    // Calcular ARR (Annual Recurring Revenue)
    const arr = isPostgres
      ? await Pago.getARR()
      : Pago.aggregate([
      {
        $match: {
          status: 'aprobado',
          fechaAprobacion: { $gte: inicioAnio }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$monto' }
        }
      }
    ]);
    
    // Pagos pendientes de revisión
    const pagosPendientes = isPostgres
      ? await Pago.countByStatus('pendiente')
      : Pago.countDocuments({ status: 'pendiente' });
    
    // Cupones activos
    const cuponesActivos = isPostgres
      ? await Cupon.countActivos()
      : Cupon.countDocuments({ 
          isActive: true,
          fechaExpiracion: { $gt: ahora }
        });
    
    // Total de usuarios en la plataforma
    const totalUsuarios = isPostgres
      ? await User.countActive()
      : User.countDocuments({
          isActive: { $ne: false }
        });
    
    // Formatear respuesta
    let metricas;
    let mrrTotal = 0;
    let arrTotal = 0;
    let totalGlobalGB = 0;
    let promedioPorEmpresaGB = 0;
    let maxPorEmpresaGB = 0;
    let porStatusObj = {};

    if (isPostgres) {
      metricas = metricasGenerales || {
        totalEmpresas: 0,
        empresasActivas: 0,
        empresasDemo: 0,
        empresasSuspendidas: 0,
        empresasPendiente: 0,
        totalAlmacenamiento: 0
      };
      mrrTotal = mrr?.mrr || 0;
      arrTotal = arr?.arr || 0;
      
      const totalUsadoVal = almacenamientoGlobal?.totalUsado !== undefined ? almacenamientoGlobal.totalUsado : almacenamientoGlobal?.totalusado;
      const promedioVal = almacenamientoGlobal?.promedioPorEmpresa !== undefined ? almacenamientoGlobal.promedioPorEmpresa : almacenamientoGlobal?.promedioporempresa;
      const maxVal = almacenamientoGlobal?.maxUsado !== undefined ? almacenamientoGlobal.maxUsado : almacenamientoGlobal?.maxusado;

      totalGlobalGB = parseFloat(totalUsadoVal) || 0;
      promedioPorEmpresaGB = parseFloat(promedioVal) || 0;
      maxPorEmpresaGB = parseFloat(maxVal) || 0;
      
      porStatusObj = (empresasPorStatus || []).reduce((acc, curr) => {
        const status = curr.status || 'desconocido';
        acc[status] = parseInt(curr.cantidad) || 0;
        return acc;
      }, {});
    } else {
      metricas = metricasGenerales[0] || {
        totalEmpresas: 0,
        empresasActivas: 0,
        empresasDemo: 0,
        empresasSuspendidas: 0,
        empresasPendiente: 0,
        totalAlmacenamiento: 0
      };
      mrrTotal = mrr[0]?.total || 0;
      arrTotal = arr[0]?.total || 0;
      totalGlobalGB = parseFloat(almacenamientoGlobal[0]?.totalUsado) || 0;
      promedioPorEmpresaGB = parseFloat(almacenamientoGlobal[0]?.promedioPorEmpresa) || 0;
      maxPorEmpresaGB = parseFloat(almacenamientoGlobal[0]?.maxUsado) || 0;
      
      porStatusObj = (empresasPorStatus || []).reduce((acc, curr) => {
        acc[curr._id] = curr.cantidad;
        return acc;
      }, {});
    }
    
    res.json({
      exito: true,
      data: {
        resumen: {
          totalEmpresas: metricas.totalEmpresas,
          empresasActivas: metricas.empresasActivas,
          empresasDemo: metricas.empresasDemo,
          empresasSuspendidas: metricas.empresasSuspendidas,
          empresasPendiente: metricas.empresasPendiente,
          totalUsuarios,
          pagosPendientesRevision: pagosPendientes,
          cuponesActivos
        },
        finanzas: {
          mrr: mrrTotal,
          arr: arrTotal,
          moneda: 'MXN'
        },
        almacenamiento: {
          totalGlobalGB: totalGlobalGB.toFixed(2),
          promedioPorEmpresaGB: promedioPorEmpresaGB.toFixed(2),
          maxPorEmpresaGB: maxPorEmpresaGB.toFixed(2)
        },
        distribucion: {
          porPlan: empresasPorPlan,
          porStatus: porStatusObj,
          ingresosMensuales: ingresosPorMes
        }
      }
    });
    
  } catch (error) {
    console.error('Error en getMetrics:', error);
    res.status(500).json({
      error: 'Error obteniendo métricas',
      detalle: error.message
    });
  }
};

/**
 * GET /api/admin/empresas
 * Listar todas las empresas con filtros
 */
exports.getEmpresas = async (req, res) => {
  try {
    console.log('🔍 DEBUG getEmpresas - Iniciando');
    console.log('🔍 DEBUG getEmpresas - isPostgres:', isPostgres);
    console.log('🔍 DEBUG getEmpresas - req.user:', req.user ? JSON.stringify(req.user, null, 2) : 'NULL');
    
    const { 
      status, 
      planId, 
      search, 
      page = 1, 
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'desc'
    } = req.query;
    
    console.log('🔍 DEBUG getEmpresas - Query params:', { status, planId, search, page, limit, sortBy, sortOrder });
    
    // Construir filtro
    const filtro = {}; // Eliminado isDeleted: false
    
    if (status) filtro.status = status;
    if (planId) filtro['plan.id'] = planId;
    if (search) {
      filtro.$or = [
        { nombre: { $regex: search, $options: 'i' } },
        { empresaId: { $regex: search, $options: 'i' } },
        { 'contacto.emailFacturacion': { $regex: search, $options: 'i' } }
      ];
    }
    
    console.log('🔍 DEBUG getEmpresas - Filtro construido:', JSON.stringify(filtro, null, 2));
    
    // Paginación
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
    
    console.log('🔍 DEBUG getEmpresas - Paginación:', { skip, limit, sort });
    
    console.log('🔍 DEBUG getEmpresas - Ejecutando consulta...');
    
    if (isPostgres) {
      console.log('🔍 DEBUG getEmpresas - Usando PostgreSQL - Empresa.findByFilters');
      
      const empresas = await Empresa.findByFilters(filtro, {
        limit: parseInt(limit),
        offset: skip,
        orderBy: { column: 'created_at', direction: sort.sortBy === 'asc' ? 'asc' : 'desc' }
      });
      
      const total = await Empresa.countByFilters(filtro);
      
      console.log('✅ DEBUG getEmpresas - Empresas encontradas (PostgreSQL):', empresas.length);
      console.log('✅ DEBUG getEmpresas - Total empresas (PostgreSQL):', total);
      
      const empresasMapeadas = empresas.map(emp => ({
        ...emp,
        _id: emp.id,
        empresaId: emp.empresa_id
      }));

      res.json({
        exito: true,
        data: empresasMapeadas,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      });
    } else {
      console.log('🔍 DEBUG getEmpresas - Usando MongoDB - Promise.all');
      
      const [empresas, total] = await Promise.all([
        Empresa.find(filtro)
          .populate('creadoPor', 'nombre email')
          .sort(sort)
          .skip(skip)
          .limit(parseInt(limit)),
        Empresa.countDocuments(filtro)
      ]);
      
      console.log('✅ DEBUG getEmpresas - Empresas encontradas (MongoDB):', empresas.length);
      console.log('✅ DEBUG getEmpresas - Total empresas (MongoDB):', total);
      
      res.json({
        exito: true,
        data: empresas,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      });
    }
    
  } catch (error) {
    console.error('❌ ERROR en getEmpresas:', error);
    console.error('❌ ERROR Stack:', error.stack);
    console.error('❌ ERROR Message:', error.message);
    console.error('❌ ERROR Type:', typeof error);
    
    // Intentar stringificar el error de forma segura
    let errorString;
    try {
      errorString = JSON.stringify(error, null, 2);
    } catch (stringifyError) {
      errorString = `Error no serializable: ${error.message}`;
    }
    
    console.error('❌ ERROR Stringified:', errorString);
    
    res.status(500).json({
      error: 'Error obteniendo empresas',
      detalle: error.message || 'Error desconocido',
      tipo: typeof error,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

/**
 * POST /api/admin/empresas
 * Crear una nueva empresa desde el admin
 */
exports.crearEmpresa = async (req, res) => {
  try {
    const { Empresa, Plan, User, isPostgres } = getModels();
    const bcrypt = require('bcryptjs');
    
    // Adaptar nombres de campos del frontend a los del backend
    const nombre = req.body.nombre;
    const empresaId = req.body.empresaId ? req.body.empresaId.toLowerCase().trim().replace(/\s+/g, '-') : '';
    const email = req.body.email;
    const password = req.body.password || 'TempPass123!';
    const planId = req.body.planId || req.body.plan;
    const nombreAdmin = req.body.nombreAdmin || req.body.contactoNombre;

    console.log('📥 POST /api/admin/empresas - Body recibido:', req.body);

    // Validaciones
    const camposFaltantes = [];
    if (!nombre) camposFaltantes.push('nombre');
    if (!empresaId) camposFaltantes.push('empresaId');
    if (!email) camposFaltantes.push('email');
    if (!nombreAdmin) camposFaltantes.push('nombreAdmin/contactoNombre');

    if (camposFaltantes.length > 0) {
      return res.status(400).json({
        error: `Faltan campos requeridos: ${camposFaltantes.join(', ')}`,
        code: 'MISSING_FIELDS'
      });
    }

    // Verificar que empresaId no exista
    const empresaExistente = await Empresa.findByEmpresaId(empresaId.toLowerCase());
    if (empresaExistente) {
      return res.status(409).json({
        error: 'El empresaId ya está en uso',
        code: 'EMPRESAID_EXISTS'
      });
    }

    // Verificar que email no exista
    const emailExistente = await User.findByEmail(email.toLowerCase());
    if (emailExistente) {
      return res.status(409).json({
        error: 'El email ya está registrado',
        code: 'EMAIL_EXISTS'
      });
    }

    // Buscar plan
    let plan = null;
    if (planId && !isNaN(planId)) {
      plan = await Plan.findById(parseInt(planId));
    }
    
    if (!plan && planId) {
      const db = require('../db/knex');
      plan = await db('planes')
        .where('nombre', 'ILIKE', `%${planId}%`)
        .orWhere('slug', 'ILIKE', `%${planId}%`)
        .first();
    }
    
    if (!plan) {
      const db = require('../db/knex');
      plan = await db('planes').where({ is_free: true }).first() || await db('planes').first();
    }
    
    if (!plan) {
      return res.status(400).json({ error: 'No se encontró ningún plan disponible para asignar' });
    }

    // Crear empresa
    let limitesObj = plan.limites;
    if (typeof limitesObj === 'string') {
      try { limitesObj = JSON.parse(limitesObj); } catch (e) { limitesObj = {}; }
    }
    const planConfig = {
      id: plan.id,
      nombre: plan.nombre,
      precio: plan.precio_mensual || 0,
      limites: {
        usuarios: parseInt(limitesObj?.usuarios) || 5,
        formularios: parseInt(limitesObj?.formularios) || 10,
        storage: parseInt(limitesObj?.storage) || 1024,
        respuestas: parseInt(limitesObj?.respuestas) || 1000,
        grupos: parseInt(limitesObj?.grupos) || 0
      }
    };

    const passwordHash = bcrypt.hashSync(password, 10);

    const nuevaEmpresa = await Empresa.create({
      empresaId: empresaId.toLowerCase(),
      nombre,
      slug: empresaId.toLowerCase(),
      email: email.toLowerCase(),
      password: passwordHash,
      status: 'activa',
      plan: planConfig,
      usados: { usuarios: 1, formularios: 0, storage: 0, respuestas: 0 },
      branding: { nombreApp: nombre }
    });

    // Crear usuario gerente
    const nuevoGerente = await User.create({
      nombre: nombreAdmin,
      email: email.toLowerCase(),
      password: passwordHash,
      rol: 'gerente',
      empresaId: empresaId.toLowerCase(),
      isActive: true
    });

    res.status(201).json({
      exito: true,
      mensaje: 'Empresa creada exitosamente',
      data: {
        empresa: {
          _id: nuevaEmpresa.id,
          id: nuevaEmpresa.id,
          empresaId: nuevaEmpresa.empresa_id,
          nombre: nuevaEmpresa.nombre,
          status: nuevaEmpresa.status
        },
        gerente: {
          _id: nuevoGerente.id,
          id: nuevoGerente.id,
          nombre: nuevoGerente.nombre,
          email: nuevoGerente.email
        }
      }
    });

  } catch (error) {
    console.error('❌ Error detallado en crearEmpresa:', error);
    res.status(500).json({
      error: 'Error creando empresa',
      detalle: error.message
    });
  }
};

/**
 * POST /api/admin/planes
 * Crear un nuevo plan
 */
exports.crearPlan = async (req, res) => {
  try {
    const { Plan } = getModels();
    const { nombre, slug, descripcion, precioMensual, precioAnual, limites, caracteristicas, isPublic, isDestacado, orden } = req.body;
    
    const plan = new Plan({
      nombre,
      slug,
      descripcion,
      precioMensual,
      precioAnual,
      limites: {
        usuarios: parseInt(limites?.usuarios) || 5,
        formularios: parseInt(limites?.formularios) || 10,
        storage: parseInt(limites?.storage) || 100,
        respuestas: parseInt(limites?.respuestas) || 1000
      },
      caracteristicas,
      isPublic: isPublic !== undefined ? isPublic : true,
      isDestacado: isDestacado || false,
      orden: orden || 0
    });
    
    await plan.save();
    
    res.status(201).json({
      exito: true,
      mensaje: 'Plan creado exitosamente',
      data: plan
    });
    
  } catch (error) {
    console.error('Error en crearPlan:', error);
    res.status(500).json({
      error: 'Error creando plan',
      detalle: error.message
    });
  }
};

/**
 * PUT /api/admin/planes/:id
 * Actualizar un plan existente
 */
exports.actualizarPlan = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    // Si se actualiza el slug, verificar que no exista otro
    if (updateData.slug) {
      const existente = await Plan.findOne({
        slug: updateData.slug,
        _id: { $ne: id }
      });
      if (existente) {
        return res.status(409).json({
          error: 'Ya existe otro plan con ese slug'
        });
      }
    }
    
    const plan = await Plan.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );
    
    if (!plan) {
      return res.status(404).json({ error: 'Plan no encontrado' });
    }
    
    res.json({
      exito: true,
      mensaje: 'Plan actualizado exitosamente',
      data: plan
    });
    
  } catch (error) {
    console.error('Error en getMetrics:', error);
    res.status(500).json({
      error: 'Error obteniendo métricas',
      detalle: error.message
    });
  }
};

/**
 * GET /api/admin/pagos
 * Listar todos los pagos con filtros
 */
exports.getPagos = async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const db = require('../db/knex');
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    let countQuery = db('pagos');
    let dataQuery = db('pagos as p')
      .leftJoin('empresas as e', 'p.empresa_id', 'e.empresa_id')
      .leftJoin('planes as pl', 'p.plan_id', 'pl.id')
      .leftJoin('users as u', 'p.revisado_por', 'u.id');
      
    if (status) {
      countQuery = countQuery.where('status', status);
      dataQuery = dataQuery.where('p.status', status);
    }
    
    const totalResult = await countQuery.count('id as count').first();
    const total = parseInt(totalResult.count);
    
    const pagos = await dataQuery
      .select([
        'p.id',
        'p.empresa_id as p_empresa_id',
        'p.plan_id as p_plan_id',
        'p.revisado_por as p_revisado_por',
        'p.metodo',
        'p.monto',
        'p.moneda',
        'p.periodo',
        'p.referencia_externa',
        'p.comprobante_url',
        'p.notas',
        'p.status',
        'p.motivo_rechazo',
        'p.fecha_peticion',
        'p.fecha_revision',
        'p.fecha_expiracion'
      ])
      .orderBy('p.fecha_peticion', 'desc')
      .offset(skip)
      .limit(parseInt(limit));
      
    const formattedPagos = await Promise.all(pagos.map(async (p) => {
      const empresa = await db('empresas').where({ empresa_id: p.p_empresa_id }).first();
      const plan = p.p_plan_id ? await db('planes').where({ id: p.p_plan_id }).first() : null;
      const revisor = p.p_revisado_por ? await db('users').where({ id: p.p_revisado_por }).first() : null;
      
      let emailFacturacion = '';
      if (empresa && empresa.contacto) {
        try {
          const contacto = typeof empresa.contacto === 'string' ? JSON.parse(empresa.contacto) : empresa.contacto;
          emailFacturacion = contacto?.emailFacturacion || '';
        } catch (e) {}
      }
      
      return {
        _id: p.id,
        id: p.id,
        empresaId: {
          _id: p.p_empresa_id,
          nombre: empresa ? empresa.nombre : 'Sin nombre',
          slug: p.p_empresa_id,
          contacto: {
            emailFacturacion
          }
        },
        planId: p.p_plan_id ? {
          _id: p.p_plan_id,
          nombre: plan ? plan.nombre : 'Plan Desconocido'
        } : null,
        revisadoPor: p.p_revisado_por ? {
          _id: p.p_revisado_por,
          nombre: revisor ? revisor.nombre : 'Usuario',
          email: revisor ? revisor.email : ''
        } : null,
        metodo: p.metodo,
        monto: parseFloat(p.monto),
        moneda: p.moneda,
        periodo: p.periodo,
        referenciaExterna: p.referencia_externa,
        comprobanteUrl: p.comprobante_url,
        notas: p.notas,
        status: p.status,
        motivoRechazo: p.motivo_rechazo,
        fechaPeticion: p.fecha_peticion,
        fechaRevision: p.fecha_revision,
        fechaExpiracion: p.fecha_expiracion
      };
    }));
    
    res.json({
      exito: true,
      data: formattedPagos,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });
    
  } catch (error) {
    console.error('Error en getPagos:', error);
    res.status(500).json({
      error: 'Error obteniendo pagos',
      detalle: error.message
    });
  }
};

/**
 * PATCH /api/admin/pagos/:id/aprobar
 * Aprobar un pago y extender vigencia de la empresa
 */
exports.aprobarPago = async (req, res) => {
  const db = require('../db/knex');
  
  try {
    const { id } = req.params;
    const { notas } = req.body;
    const adminId = req.user.id;
    
    const resultado = await db.transaction(async (trx) => {
      const pago = await trx('pagos').where({ id }).first();
      if (!pago) {
        throw new Error('PAGO_NOT_FOUND');
      }
      
      if (pago.status === 'aprobado') {
        throw new Error('PAGO_ALREADY_APPROVED');
      }
      
      const empresa = await trx('empresas').where({ empresa_id: pago.empresa_id }).first();
      if (!empresa) {
        throw new Error('EMPRESA_NOT_FOUND');
      }
      
      const planConfig = typeof empresa.plan_config === 'string' 
        ? JSON.parse(empresa.plan_config) 
        : (empresa.plan_config || {});
      
      const ahora = new Date();
      
      let mesesAgregados = 1;
      if (pago.periodo === 'anual') mesesAgregados = 12;
      else if (pago.periodo === 'semestral') mesesAgregados = 6;
      else if (pago.periodo === 'trimestral') mesesAgregados = 3;
      
      let fechaBase = ahora;
      if (planConfig.fechaVencimiento) {
        const checkBase = new Date(planConfig.fechaVencimiento);
        if (checkBase > ahora) {
          fechaBase = checkBase;
        }
      }
      
      const nuevaFechaVencimiento = new Date(fechaBase);
      nuevaFechaVencimiento.setMonth(nuevaFechaVencimiento.getMonth() + mesesAgregados);
      
      planConfig.fechaVencimiento = nuevaFechaVencimiento.toISOString();
      
      await trx('empresas')
        .where({ id: empresa.id })
        .update({
          status: 'activa',
          motivo_suspension: null,
          plan_config: JSON.stringify(planConfig),
          ultimo_pago: ahora,
          updated_at: ahora
        });
        
      const [pagoActualizado] = await trx('pagos')
        .where({ id })
        .update({
          status: 'aprobado',
          revisado_por: adminId,
          fecha_revision: ahora,
          fecha_expiracion: nuevaFechaVencimiento,
          notas: notas || pago.notes || pago.notas,
          updated_at: ahora
        })
        .returning('*');
        
      return {
        pago: pagoActualizado,
        empresa,
        nuevaFechaVencimiento,
        mesesAgregados
      };
    });
    
    res.json({
      exito: true,
      mensaje: 'Pago aprobado exitosamente',
      data: {
        pago: {
          ...resultado.pago,
          metadata: resultado.pago.metadata ? (typeof resultado.pago.metadata === 'string' ? JSON.parse(resultado.pago.metadata) : resultado.pago.metadata) : null,
          datos_transaccion: resultado.pago.datos_transaccion ? (typeof resultado.pago.datos_transaccion === 'string' ? JSON.parse(resultado.pago.datos_transaccion) : resultado.pago.datos_transaccion) : null
        },
        empresaActualizada: {
          id: resultado.empresa.id,
          nuevoStatus: 'activa',
          fechaVencimiento: resultado.nuevaFechaVencimiento,
          diasAgregados: resultado.mesesAgregados * 30
        }
      }
    });
    
  } catch (error) {
    console.error('Error en aprobarPago:', error);
    if (error.message === 'PAGO_NOT_FOUND') {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    if (error.message === 'PAGO_ALREADY_APPROVED') {
      return res.status(400).json({ error: 'Este pago ya fue aprobado' });
    }
    if (error.message === 'EMPRESA_NOT_FOUND') {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    res.status(500).json({
      error: 'Error aprobando pago',
      detalle: error.message
    });
  }
};

/**
 * PATCH /api/admin/pagos/:id/rechazar
 * Rechazar un pago
 */
exports.rechazarPago = async (req, res) => {
  const db = require('../db/knex');
  try {
    const { id } = req.params;
    const { razon } = req.body;
    const adminId = req.user.id;
    
    if (!razon) {
      return res.status(400).json({
        error: 'Debe proporcionar una razón para rechazar'
      });
    }
    
    const [pago] = await db('pagos')
      .where({ id })
      .update({
        status: 'rechazado',
        revisado_por: adminId,
        fecha_revision: new Date(),
        motivo_rechazo: razon,
        updated_at: new Date()
      })
      .returning('*');
    
    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    
    res.json({
      exito: true,
      mensaje: 'Pago rechazado',
      data: pago
    });
    
  } catch (error) {
    console.error('Error en rechazarPago:', error);
    res.status(500).json({
      error: 'Error rechazando pago',
      detalle: error.message
    });
  }
};

/**
 * POST /api/admin/cupones
 * Crear un nuevo cupón
 */
exports.crearCupon = async (req, res) => {
  try {
    const {
      codigo,
      tipo,
      descuento,
      usosMaximos,
      usosMaximosPorEmpresa,
      fechaExpiracion,
      montoMinimo,
      planesAplicables
    } = req.body;
    
    // Validar código único
    const existente = await Cupon.findOne({ codigo: codigo.toUpperCase() });
    if (existente) {
      return res.status(409).json({
        error: 'Ya existe un cupón con ese código'
      });
    }
    
    const cupon = new Cupon({
      codigo: codigo.toUpperCase(),
      tipo,
      descuento,
      usosMaximos: usosMaximos || 100,
      usosMaximosPorEmpresa: usosMaximosPorEmpresa || 1,
      fechaExpiracion: new Date(fechaExpiracion),
      montoMinimo: montoMinimo || 0,
      planesAplicables: planesAplicables || [],
      creadoPor: req.user.id
    });
    
    await cupon.save();
    
    res.status(201).json({
      exito: true,
      mensaje: 'Cupón creado exitosamente',
      data: cupon
    });
    
  } catch (error) {
    console.error('Error en crearCupon:', error);
    res.status(500).json({
      error: 'Error creando cupón',
      detalle: error.message
    });
  }
};

/**
 * PUT /api/admin/empresas/:id
 * Actualizar empresa (SuperAdmin)
 */
exports.updateEmpresa = async (req, res) => {
  console.log('📥 PUT /api/admin/empresas/:id - Body:', { ...req.body, password: req.body.password ? '***' : undefined });
  console.log('🔍 Params ID:', req.params.id);
  try {
    const { id } = req.params;
    const { plan, password, ...updateData } = req.body;
    const bcrypt = require('bcryptjs');
    const db = require('../db/knex');

    // Buscar la empresa
    const empresa = await Empresa.findById(id);
    if (!empresa) {
      console.log('❌ Empresa no encontrada:', id);
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    let planConfig = empresa.plan_config;
    if (typeof planConfig === 'string') {
      try {
        planConfig = JSON.parse(planConfig);
      } catch (e) {
        planConfig = {};
      }
    }
    
    // Si se envía plan, actualizar plan_config
    if (plan) {
      let planDoc = null;
      if (!isNaN(plan)) {
        planDoc = await Plan.findById(parseInt(plan));
      }
      
      if (!planDoc) {
        planDoc = await db('planes')
          .where('nombre', 'ILIKE', `%${plan}%`)
          .orWhere('slug', 'ILIKE', `%${plan}%`)
          .first();
      }
      
      if (planDoc) {
        console.log('✅ Plan encontrado:', planDoc.nombre);
        let limitesObj = planDoc.limites;
        if (typeof limitesObj === 'string') {
          try { limitesObj = JSON.parse(limitesObj); } catch (e) { limitesObj = {}; }
        }
        planConfig = {
          id: planDoc.id,
          nombre: planDoc.nombre,
          precio: planDoc.precio_mensual || 0,
          limites: {
            usuarios: parseInt(limitesObj?.usuarios) || 5,
            formularios: parseInt(limitesObj?.formularios) || 10,
            storage: parseInt(limitesObj?.storage) || 1024,
            respuestas: parseInt(limitesObj?.respuestas) || 1000,
            grupos: parseInt(limitesObj?.grupos) || 0
          }
        };
      }
    }
    
    // Normalizar status
    let targetStatus = empresa.status;
    if (updateData.status !== undefined) {
      const s = updateData.status.toLowerCase();
      if (s === 'activo' || s === 'activa') targetStatus = 'activa';
      else if (s === 'suspendido' || s === 'suspendida') targetStatus = 'suspendida';
      else if (s === 'pendiente' || s === 'pendiente_pago') targetStatus = 'pendiente';
      else if (s === 'demo') targetStatus = 'demo';
      else if (s === 'eliminada' || s === 'eliminado') targetStatus = 'eliminada';
      else targetStatus = s;
    }

    const dataToUpdate = {
      nombre: updateData.nombre !== undefined ? updateData.nombre : empresa.nombre,
      email: updateData.email !== undefined ? updateData.email : empresa.email,
      status: targetStatus,
      plan: planConfig
    };

    // Actualizar contraseña solo si se envió una
    let passwordHash = null;
    if (password && password.trim().length >= 8) {
      passwordHash = bcrypt.hashSync(password.trim(), 10);
      dataToUpdate.password = passwordHash;
      console.log('🔑 Actualizando contraseña de la empresa');
    }
    
    // Actualizar empresa en PostgreSQL
    const empresaActualizada = await Empresa.update(id, dataToUpdate);

    // Si se cambió la contraseña, también actualizarla en el usuario gerente
    if (passwordHash) {
      await db('users')
        .where({ empresa_id: empresa.empresa_id, rol: 'gerente' })
        .update({ password: passwordHash, updated_at: new Date() });
      console.log('🔑 Contraseña del gerente actualizada');
    }
    
    res.json({
      exito: true,
      data: {
        ...empresaActualizada,
        _id: empresaActualizada.id,
        id: empresaActualizada.id,
        empresaId: empresaActualizada.empresa_id
      }
    });
  } catch (error) {
    console.error('❌ Error en updateEmpresa:', error);
    res.status(500).json({ error: 'Error actualizando empresa', detalle: error.message });
  }
};

/**
 * PATCH /api/admin/empresas/:id/suspender
 * Suspender empresa (SuperAdmin)
 */
exports.suspenderEmpresa = async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo, reason } = req.body;
    const motivoStr = motivo || reason || 'Suspendida por el administrador';
    
    const { Empresa } = getModels();
    const empresa = await Empresa.findById(id);
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    const empresaActualizada = await Empresa.update(id, {
      status: 'suspendida',
      motivoSuspension: motivoStr
    });
    
    res.json({
      exito: true,
      mensaje: 'Empresa suspendida exitosamente',
      data: {
        ...empresaActualizada,
        _id: empresaActualizada.id,
        id: empresaActualizada.id,
        empresaId: empresaActualizada.empresa_id
      }
    });
  } catch (error) {
    console.error('❌ Error en suspenderEmpresa:', error);
    res.status(500).json({ error: 'Error suspendiendo empresa', detalle: error.message });
  }
};

/**
 * PATCH /api/admin/empresas/:id/activar
 * Activar empresa (SuperAdmin)
 */
exports.activarEmpresa = async (req, res) => {
  try {
    const { id } = req.params;
    
    const { Empresa } = getModels();
    const empresa = await Empresa.findById(id);
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    const empresaActualizada = await Empresa.update(id, {
      status: 'activa',
      motivoSuspension: null
    });
    
    res.json({
      exito: true,
      mensaje: 'Empresa activada exitosamente',
      data: {
        ...empresaActualizada,
        _id: empresaActualizada.id,
        id: empresaActualizada.id,
        empresaId: empresaActualizada.empresa_id
      }
    });
  } catch (error) {
    console.error('❌ Error en activarEmpresa:', error);
    res.status(500).json({ error: 'Error activando empresa', detalle: error.message });
  }
};

/**
 * POST /api/admin/planes
 * Crear un nuevo plan (SuperAdmin)
 */
exports.crearPlan = async (req, res) => {
  try {
    const { nombre, precioMensual, descripcion, limites } = req.body;
    
    // Generar slug
    const slug = nombre.toLowerCase().replace(/\s+/g, '-');
    
    const PlanModel = require('../models-pg/Plan');

    const nuevoPlan = await PlanModel.create({
      nombre,
      slug,
      descripcion,
      precioMensual: parseFloat(precioMensual) || 0,
      precioAnual: (parseFloat(precioMensual) || 0) * 10,
      limites,
      isActive: true,
      isPublico: true
    });
    
    res.status(201).json({
      exito: true,
      mensaje: 'Plan creado exitosamente',
      data: nuevoPlan
    });
  } catch (error) {
    console.error('❌ Error en crearPlan:', error);
    res.status(500).json({ error: 'Error creando plan', detalle: error.message });
  }
};

/**
 * PUT /api/admin/planes/:id
 * Actualizar plan existente (SuperAdmin)
 */
exports.actualizarPlan = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, precioMensual, descripcion, limites, isActive } = req.body;
    
    const PlanModel = require('../models-pg/Plan');
    
    const planExistente = await PlanModel.findById(id);
    if (!planExistente) {
      return res.status(404).json({ error: 'Plan no encontrado' });
    }
    
    const slug = nombre ? nombre.toLowerCase().replace(/\s+/g, '-') : undefined;
    const updateData = {};
    if (nombre !== undefined) updateData.nombre = nombre;
    if (slug !== undefined) updateData.slug = slug;
    if (descripcion !== undefined) updateData.descripcion = descripcion;
    if (precioMensual !== undefined) {
      updateData.precioMensual = parseFloat(precioMensual) || 0;
      updateData.precioAnual = updateData.precioMensual * 10;
    }
    if (limites !== undefined) updateData.limites = limites;
    if (isActive !== undefined) updateData.isActive = isActive;
    
    const planActualizado = await PlanModel.update(id, updateData);
    
    res.json({
      exito: true,
      mensaje: 'Plan actualizado exitosamente',
      data: planActualizado
    });
  } catch (error) {
    console.error('❌ Error en actualizarPlan:', error);
    res.status(500).json({ error: 'Error actualizando plan', detalle: error.message });
  }
};

/**
 * =======================
 * GESTIÓN DE PAGOS
 * =======================
 */

/**
 * GET /api/admin/pagos
 * Listar pagos con datos de la empresa y plan
 */
exports.getPagos = async (req, res) => {
  try {
    const status = req.query.status;
    const db = require('../db/knex');
    let query = db('pagos')
      .join('empresas', 'pagos.empresa_id', 'empresas.empresa_id')
      .join('planes', 'pagos.plan_id', 'planes.id')
      .select(
        'pagos.*',
        'empresas.nombre as empresa_nombre',
        'empresas.slug as empresa_slug',
        'empresas.empresa_id as empresa_empresa_id',
        'planes.nombre as plan_nombre'
      )
      .orderBy('pagos.created_at', 'desc');

    if (status && status !== 'todos') {
      query = query.where('pagos.status', status);
    }
    
    const pagosRows = await query;
    
    // Map to frontend Vue format
    const pagosMapped = pagosRows.map(p => ({
      _id: p.id,
      id: p.id,
      monto: parseFloat(p.monto),
      fechaPeticion: p.fecha_peticion || p.created_at,
      status: p.status,
      referenciaBancaria: p.referencia_externa || p.referencia_bancaria || p.transaction_id || '',
      comprobanteUrl: p.comprobante_url || p.comprobante || '',
      metodoPago: p.metodo_pago || p.metodo || 'No especificado',
      empresaId: {
        _id: p.empresa_id,
        nombre: p.empresa_nombre,
        slug: p.empresa_slug,
        empresaId: p.empresa_empresa_id
      },
      planId: {
        _id: p.plan_id,
        nombre: p.plan_nombre
      }
    }));

    res.json({ exito: true, data: pagosMapped });
  } catch (error) {
    console.error('❌ Error obteniendo pagos:', error);
    res.status(500).json({ error: 'Error obteniendo pagos', detalle: error.message });
  }
};

/**
 * PATCH /api/admin/pagos/:id/aprobar
 */
exports.aprobarPago = async (req, res) => {
  try {
    const pagoId = req.params.id;
    const { notas } = req.body;
    
    const db = require('../db/knex');
    const pago = await db('pagos').where({ id: pagoId }).first();
    
    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    
    if (pago.status === 'aprobado') {
      return res.status(400).json({ error: 'El pago ya estaba aprobado' });
    }
    
    // 1. Actualizar el pago
    await db('pagos').where({ id: pagoId }).update({
      status: 'aprobado',
      fecha_revision: new Date(),
      revisado_por: req.user.id,
      notas: notas || pago.notas
    });
    
    // 2. Actualizar plan y activar empresa
    const plan = await db('planes').where({ id: pago.plan_id }).first();
    const empresa = await db('empresas').where({ empresa_id: pago.empresa_id }).first();
    
    if (empresa && plan) {
      let limitesObj = plan.limites;
      if (typeof limitesObj === 'string') {
        try { limitesObj = JSON.parse(limitesObj); } catch(e) { limitesObj = {}; }
      }
      
      const planConfig = {
        id: plan.id,
        nombre: plan.nombre,
        precio: plan.precio_mensual || 0,
        limites: {
          usuarios: parseInt(limitesObj?.usuarios) || 5,
          formularios: parseInt(limitesObj?.formularios) || 10,
          storage: parseInt(limitesObj?.storage) || 1024,
          respuestas: parseInt(limitesObj?.respuestas) || 1000,
          grupos: parseInt(limitesObj?.grupos) || 0
        }
      };
      
      const isAnual = pago.periodo === 'anual' || parseFloat(pago.monto) > (parseFloat(plan.precio_mensual) * 10);
      const expiracionStr = isAnual ? '+1 year' : '+1 month';
      
      await db('empresas').where({ id: empresa.id }).update({
        status: 'activa',
        plan_config: JSON.stringify(planConfig),
        demo_expira: db.raw(`CURRENT_TIMESTAMP + INTERVAL '${expiracionStr}'`) 
      });
    }

    res.json({ exito: true, mensaje: 'Pago aprobado exitosamente' });
  } catch (error) {
    console.error('❌ Error aprobando pago:', error);
    res.status(500).json({ error: 'Error aprobando pago', detalle: error.message });
  }
};

/**
 * PATCH /api/admin/pagos/:id/rechazar
 */
exports.rechazarPago = async (req, res) => {
  try {
    const pagoId = req.params.id;
    const { razon } = req.body;
    
    const db = require('../db/knex');
    const pago = await db('pagos').where({ id: pagoId }).first();
    
    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    
    await db('pagos').where({ id: pagoId }).update({
      status: 'rechazado',
      motivo_rechazo: razon,
      fecha_revision: new Date(),
      revisado_por: req.user.id
    });
    
    res.json({ exito: true, mensaje: 'Pago rechazado exitosamente' });
  } catch (error) {
    console.error('❌ Error rechazando pago:', error);
    res.status(500).json({ error: 'Error rechazando pago', detalle: error.message });
  }
};
