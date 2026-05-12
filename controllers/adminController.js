require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/adminController.js - Controlador SuperAdmin para SaaS
// VERSIÓN POSTGRES PURA - Migración Completa
const Empresa = require('../models-pg/Empresa');
const Plan = require('../models-pg/Plan');
const Pago = require('../models-pg/Pago');
const User = require('../models-pg/User');
const Cupon = require('../models-pg/Cupon');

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
    const metricas = metricasGenerales[0] || {
      totalEmpresas: 0,
      empresasActivas: 0,
      empresasDemo: 0,
      empresasSuspendidas: 0,
      empresasPendiente: 0,
      totalAlmacenamiento: 0
    };
    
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
          mrr: mrr[0]?.total || 0,
          arr: arr[0]?.total || 0,
          moneda: 'MXN'
        },
        almacenamiento: {
          totalGlobalGB: almacenamientoGlobal[0]?.totalUsado?.toFixed(2) || 0,
          promedioPorEmpresaGB: almacenamientoGlobal[0]?.promedioPorEmpresa?.toFixed(2) || 0,
          maxPorEmpresaGB: almacenamientoGlobal[0]?.maxUsado?.toFixed(2) || 0
        },
        distribucion: {
          porPlan: empresasPorPlan,
          porStatus: empresasPorStatus.reduce((acc, curr) => {
            acc[curr._id] = curr.cantidad;
            return acc;
          }, {}),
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
    const empresaExistente = isPostgres
      ? await Empresa.findByEmpresaId(empresaId.toLowerCase())
      : await Empresa.findOne({ empresaId: empresaId.toLowerCase() });
    if (empresaExistente) {
      return res.status(409).json({
        error: 'El empresaId ya está en uso',
        code: 'EMPRESAID_EXISTS'
      });
    }

    // Verificar que email no exista
    const emailExistente = isPostgres
      ? await User.findByEmail(email.toLowerCase())
      : await User.findOne({ email: email.toLowerCase() });
    if (emailExistente) {
      return res.status(409).json({
        error: 'El email ya está registrado',
        code: 'EMAIL_EXISTS'
      });
    }

    // Buscar plan
    let plan = null;
    if (planId) {
      if (mongoose.Types.ObjectId.isValid(planId)) {
        plan = await Plan.findById(planId);
      }
      if (!plan) {
        plan = await Plan.findOne({ 
          $or: [
            { nombre: { $regex: planId, $options: 'i' } },
            { slug: { $regex: planId, $options: 'i' } }
          ]
        });
      }
    }
    
    if (!plan) {
      plan = await Plan.findOne({ esGratis: true }) || await Plan.findOne({});
    }
    
    if (!plan) {
      return res.status(400).json({ error: 'No se encontró ningún plan disponible para asignar' });
    }

    // Crear empresa
    let nuevaEmpresa;
    
    if (isPostgres) {
      // PostgreSQL create
      const [empresaId] = await Empresa.create({
        nombre,
        empresa_id: empresaId,
        email,
        password_hash: password, // El hash se hace en el modelo
        telefono: req.body.telefono || '',
        direccion: req.body.direccion || '',
        website: req.body.website || '',
        plan_id: plan.id,
        status: 'pendiente_pago',
        creado_por: req.user._id || req.user.id,
        plan_config: {
          plan_id: plan.id,
          nombre: plan.nombre,
          limites: {
            usuarios: plan.limite_usuarios || plan.limiteUsuarios,
            formularios: plan.limite_formularios || plan.limiteFormularios,
            storage: plan.limite_storage || plan.limiteStorage
          },
          precios: {
            mensual: plan.precio_mensual || plan.precioMensual,
            anual: plan.precio_anual || plan.precioAnual
          }
        },
        branding: {
          logo: '',
          colores: {
            primario: '#007bff',
            secundario: '#6c757d'
          }
        },
        fecha_registro: new Date()
      });
      nuevaEmpresa = await Empresa.findById(empresaId);
    } else {
      // MongoDB create (código original)
      nuevaEmpresa = new Empresa({
        empresaId: empresaId.toLowerCase(),
        nombre,
        email: email.toLowerCase(),
        password,
        status: 'activa',
        plan: {
          id: plan._id.toString(),
          nombre: plan.nombre,
          precio: plan.precioMensual || 0,
          limites: {
            usuarios: parseInt(plan.caracteristicas?.maxUsuarios) || 5,
            formularios: parseInt(plan.caracteristicas?.maxFormularios) || 10,
            storage: parseInt(plan.caracteristicas?.almacenamientoGB * 1024) || 1024,
            respuestas: parseInt(plan.caracteristicas?.maxRespuestas) || 1000
          }
        },
        usados: { usuarios: 1, formularios: 0, storage: 0, respuestas: 0 },
        branding: { nombreApp: nombre }
      });
      await nuevaEmpresa.save();
    }
    
    console.log('🚀 Intentando guardar empresa...');
    console.log('✅ Empresa guardada.');

    // Crear usuario gerente para la empresa
    const gerente = new User({
      nombre: nombreAdmin,
      email: email.toLowerCase(),
      password: password,
      rol: 'gerente',
      empresaId: empresaId.toLowerCase(),
      activo: true
    });
    
    console.log('🚀 Intentando guardar usuario gerente...');
    await gerente.save();
    console.log('✅ Usuario gerente guardado.');

    res.status(201).json({
      exito: true,
      mensaje: 'Empresa creada exitosamente',
      data: {
        empresa: {
          _id: nuevaEmpresa._id,
          empresaId: nuevaEmpresa.empresaId,
          nombre: nuevaEmpresa.nombre,
          status: nuevaEmpresa.status
        },
        gerente: {
          _id: gerente._id,
          nombre: gerente.nombre,
          email: gerente.email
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
    
    const filtro = {};
    if (status) filtro.status = status;
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [pagos, total] = await Promise.all([
      Pago.find(filtro)
        .populate('empresaId', 'nombre slug contacto.emailFacturacion')
        .populate('planId', 'nombre')
        .populate('revisadoPor', 'nombre email')
        .sort({ fechaPeticion: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Pago.countDocuments(filtro)
    ]);
    
    res.json({
      exito: true,
      data: pagos,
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
  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const { id } = req.params;
    const { notas } = req.body;
    const adminId = req.user.id;
    
    // Buscar el pago
    const pago = await Pago.findById(id).session(session);
    
    if (!pago) {
      await session.abortTransaction();
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    
    if (pago.status === 'aprobado') {
      await session.abortTransaction();
      return res.status(400).json({ error: 'Este pago ya fue aprobado' });
    }
    
    // Buscar la empresa
    const empresa = await Empresa.findById(pago.empresaId).session(session);
    
    if (!empresa) {
      await session.abortTransaction();
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    // Calcular nueva fecha de vencimiento
    const ahora = new Date();
    let mesesAgregados = pago.periodo.meses || (pago.periodo.tipo === 'anual' ? 12 : 1);
    
    // Si el plan aún no venció, agregar desde la fecha actual de vencimiento
    let fechaBase = empresa.configuracionPlan.fechaVencimiento > ahora 
      ? empresa.configuracionPlan.fechaVencimiento 
      : ahora;
    
    const nuevaFechaVencimiento = new Date(fechaBase);
    nuevaFechaVencimiento.setMonth(nuevaFechaVencimiento.getMonth() + mesesAgregados);
    
    // Actualizar empresa
    empresa.configuracionPlan.fechaVencimiento = nuevaFechaVencimiento;
    empresa.status = 'activo';
    empresa.motivoSuspension = null;
    
    await empresa.save({ session });
    
    // Actualizar pago
    pago.status = 'aprobado';
    pago.revisadoPor = adminId;
    pago.fechaAprobacion = ahora;
    pago.fechaRevision = ahora;
    pago.notasAdmin = notas || null;
    pago.vigencia = {
      fechaInicio: fechaBase,
      fechaFin: nuevaFechaVencimiento
    };
    
    await pago.save({ session });
    
    await session.commitTransaction();
    
    res.json({
      exito: true,
      mensaje: 'Pago aprobado exitosamente',
      data: {
        pago,
        empresaActualizada: {
          id: empresa._id,
          nuevoStatus: empresa.status,
          fechaVencimiento: nuevaFechaVencimiento,
          diasAgregados: mesesAgregados * 30
        }
      }
    });
    
  } catch (error) {
    await session.abortTransaction();
    console.error('Error en aprobarPago:', error);
    res.status(500).json({
      error: 'Error aprobando pago',
      detalle: error.message
    });
  } finally {
    session.endSession();
  }
};

/**
 * PATCH /api/admin/pagos/:id/rechazar
 * Rechazar un pago
 */
exports.rechazarPago = async (req, res) => {
  try {
    const { id } = req.params;
    const { razon } = req.body;
    const adminId = req.user.id;
    
    if (!razon) {
      return res.status(400).json({
        error: 'Debe proporcionar una razón para rechazar'
      });
    }
    
    const pago = await Pago.findByIdAndUpdate(
      id,
      {
        status: 'rechazado',
        revisadoPor: adminId,
        fechaRevision: new Date(),
        notasAdmin: razon
      },
      { new: true }
    );
    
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
  console.log('📥 PUT /api/admin/empresas/:id - Body:', req.body);
  console.log('🔍 Params ID:', req.params.id);
  try {
    const { id } = req.params;
    const { plan, ...updateData } = req.body;
    
    // Primero, buscar la empresa
    const empresa = await Empresa.findById(id);
    if (!empresa) {
      console.log('❌ Empresa no encontrada:', id);
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    // Si se envía plan, actualizar estructura compleja
    if (plan) {
      const Plan = require('../models/Plan');
      // Buscar el plan basándonos en el valor enviado (id, nombre o slug)
      const query = { 
        $or: [
          { _id: mongoose.Types.ObjectId.isValid(plan) ? plan : null },
          { nombre: { $regex: plan, $options: 'i' } },
          { slug: { $regex: plan, $options: 'i' } }
        ]
      };
      console.log('🔍 Buscando plan con query:', query);
      const planDoc = await Plan.findOne(query);
      
      if (planDoc) {
        console.log('✅ Plan encontrado:', planDoc.nombre);
        empresa.plan = {
          id: planDoc._id.toString(),
          nombre: planDoc.nombre,
          precio: planDoc.precioMensual || 0,
          limites: {
            usuarios: parseInt(planDoc.caracteristicas?.maxUsuarios) || 5,
            formularios: parseInt(planDoc.caracteristicas?.maxFormularios) || 10,
            storage: parseInt(planDoc.caracteristicas?.almacenamientoGB * 1024) || 1024,
            respuestas: parseInt(planDoc.caracteristicas?.maxRespuestas) || 1000
          }
        };
      } else {
        console.log('⚠️ Plan no encontrado con el valor:', plan);
      }
    }
    
    // Actualizar otros campos excluyendo 'plan' si ya se procesó
    console.log('📋 UpdateData antes de merge:', updateData);
    Object.assign(empresa, updateData);
    
    console.log('🚀 Guardando empresa actualizada...');
    await empresa.save();
    console.log('✅ Empresa actualizada.');
    
    res.json({ exito: true, data: empresa });
  } catch (error) {
    console.error('❌ Error en updateEmpresa:', error);
    res.status(500).json({ error: 'Error actualizando empresa', detalle: error.message });
  }
};
