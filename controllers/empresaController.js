require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/empresaController.js - Controlador para portal de empresas/gerentes
// VERSIÓN POSTGRES PURA - Migración Completa
const Empresa = require('../models-pg/Empresa');
const Plan = require('../models-pg/Plan');
const Pago = require('../models-pg/Pago');
const User = require('../models-pg/User');
const Formulario = require('../models-pg/Formulario');
const Grupo = require('../models-pg/Grupo');
const Cupon = require('../models-pg/Cupon');
const Respuesta = require('../models-pg/Respuesta');

// Helper para obtener modelos según feature flag
function getModels() {
  return {
    Empresa,
    Plan,
    Pago,
    User,
    Formulario,
    Grupo,
    Cupon,
    Respuesta,
    isPostgres: true
  };
}

/**
 * GET /api/empresa/usage
 * Ver contadores de uso de la empresa (usuarios, formularios, almacenamiento)
 */
exports.getUsage = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;
    const empresa = req.empresa;

    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }

    const { User, Formulario, Grupo, isPostgres } = getModels();
    
    const [usuariosCount, formulariosCount, gruposCount] = await Promise.all([
      isPostgres 
        ? User.countByEmpresa(empresaId) 
        : User.countDocuments({ empresaId, isActive: { $ne: false } }),
      isPostgres 
        ? Formulario.countByEmpresa(empresaId) 
        : Formulario.countDocuments({ empresaId, isDeleted: { $ne: true } }),
      isPostgres 
        ? Grupo.countByEmpresa(empresaId) 
        : Grupo.countDocuments({ empresaId, isDeleted: false })
    ]);

    // Normalizar límites según la base de datos
    const limites = isPostgres 
      ? empresa.plan_config?.limites || { usuarios: 5, formularios: 10, storage: 100, respuestas: 1000 }
      : empresa.plan?.limites || { usuarios: 5, formularios: 10, storage: 100, respuestas: 1000 };

    const usage = {
      usuarios: {
        usado: usuariosCount,
        limite: limites.usuarios,
        disponible: Math.max(0, limites.usuarios - usuariosCount),
        porcentaje: Math.round((usuariosCount / limites.usuarios) * 100),
        alerta: usuariosCount >= limites.usuarios * 0.9
      },
      formularios: {
        usado: formulariosCount,
        limite: limites.formularios,
        disponible: Math.max(0, limites.formularios - formulariosCount),
        porcentaje: Math.round((formulariosCount / limites.formularios) * 100),
        alerta: formulariosCount >= limites.formularios * 0.9
      },
      almacenamiento: {
        usado: parseFloat((empresa.usados?.storage !== undefined ? empresa.usados.storage : (empresa.usados_storage || 0)).toFixed(2)),
        limite: limites.storage,
        disponible: parseFloat((limites.storage - (empresa.usados?.storage !== undefined ? empresa.usados.storage : (empresa.usados_storage || 0))).toFixed(2)),
        porcentaje: Math.round(((empresa.usados?.storage !== undefined ? empresa.usados.storage : (empresa.usados_storage || 0)) / limites.storage) * 100),
        alerta: (empresa.usados?.storage !== undefined ? empresa.usados.storage : (empresa.usados_storage || 0)) >= limites.storage * 0.9
      },
      grupos: {
        usado: gruposCount,
        limite: 3,
        disponible: Math.max(0, 3 - gruposCount),
        porcentaje: Math.round((gruposCount / 3) * 100)
      }
    };

    const planInfo = {
      nombre: empresa.plan?.nombre || 'Desconocido',
      precioMensual: empresa.plan?.precio || 0
    };

    const suscripcion = {
      status: empresa.status,
      estaActiva: empresa.status === 'activa'
    };

    res.json({
      exito: true,
      data: {
        empresa: {
          nombre: empresa.nombre,
          slug: empresa.empresaId,
          logoUrl: empresa.branding?.logoUrl
        },
        usage,
        plan: planInfo,
        suscripcion,
        alertas: [
          ...(usage.usuarios.alerta ? ['⚠️ Estás cerca del límite de usuarios'] : []),
          ...(usage.formularios.alerta ? ['⚠️ Estás cerca del límite de formularios'] : []),
          ...(usage.almacenamiento.alerta ? ['⚠️ Estás cerca del límite de almacenamiento'] : [])
        ]
      }
    });

  } catch (error) {
    console.error('Error en getUsage:', error);
    res.status(500).json({
      error: 'Error obteniendo uso de la empresa',
      detalle: error.message
    });
  }
};

/**
 * GET /api/empresa/limits
 * Obtener solo los límites del plan actual
 */
exports.getLimits = async (req, res) => {
  try {
    const empresa = req.empresa;

    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }

    const limites = empresa.plan?.limites || { usuarios: 5, formularios: 10, storage: 100, respuestas: 1000 };

    res.json({
      exito: true,
      data: {
        plan: {
          id: empresa.plan?.id || '',
          nombre: empresa.plan?.nombre || 'Desconocido',
          limites: {
            usuarios: limites.usuarios,
            formularios: limites.formularios,
            storage: limites.storage,
            respuestas: limites.respuestas
          }
        }
      }
    });
  } catch (error) {
    console.error('Error en getLimits:', error);
    res.status(500).json({
      error: 'Error obteniendo límites',
      detalle: error.message
    });
  }
};

/**
 * GET /api/empresa
 * Obtener información completa de la empresa
 */
exports.getEmpresaInfo = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;
    const empresa = req.empresa || await (async () => {
      let emp = null;
      const isNumeric = !isNaN(empresaId) && !isNaN(parseInt(empresaId));
      if (isNumeric) {
        try {
          emp = await Empresa.findById(empresaId);
        } catch (e) {
          console.warn('Advertencia al buscar empresa por ID numérico en getEmpresaInfo:', e.message);
        }
      }
      if (!emp) {
        emp = await Empresa.findByEmpresaId(empresaId);
      }
      return emp;
    })();
    
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada', code: 'EMPRESA_NOT_FOUND' });
    }
    
    res.json({
      exito: true,
      data: {
        ...empresa,
        empresaId: empresa.empresaId || empresa.empresa_id || null,
        plan: empresa.plan || empresa.plan_config || null
      }
    });
    
  } catch (error) {
    console.error('Error en getEmpresaInfo:', error);
    res.status(500).json({
      error: 'Error obteniendo información de empresa',
      detalle: error.message
    });
  }
};

/**
 * GET /api/empresa/metrics
 * Métricas detalladas de la empresa
 */
exports.getEmpresaMetrics = async (req, res) => {
  const db = require('../db/knex');
  try {
    const empresaId = req.user.empresaId;
    
    // Buscar la empresa por ID numérico o slug
    let empresa = null;
    const isNumeric = !isNaN(empresaId) && !isNaN(parseInt(empresaId));
    if (isNumeric) {
      try {
        empresa = await Empresa.findById(empresaId);
      } catch (e) {
        console.warn('Advertencia al buscar empresa por ID numérico en getEmpresaMetrics:', e.message);
      }
    }
    if (!empresa) {
      empresa = await Empresa.findByEmpresaId(empresaId);
    }
    
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    // Obtener métricas en paralelo utilizando Postgres models
    const [totalFormularios, totalRespuestas, totalUsuarios, respuestasPorMes] = await Promise.all([
      Formulario.countByEmpresa(empresa.empresa_id),
      Respuesta.countByEmpresa(empresa.empresa_id),
      User.countByEmpresa(empresa.empresa_id),
      db('respuestas')
        .select(
          db.raw("DATE_TRUNC('month', fecha_envio)::date as mes"),
          db.raw("COUNT(*) as count")
        )
        .where({ empresa_id: empresa.empresa_id })
        .groupBy(db.raw("DATE_TRUNC('month', fecha_envio)::date"))
        .orderBy(db.raw("DATE_TRUNC('month', fecha_envio)::date"), 'desc')
        .limit(6)
    ]);
    
    res.json({
      exito: true,
      data: {
        empresa: {
          nombre: empresa.nombre,
          status: empresa.status,
          plan: empresa.plan_config
        },
        totales: {
          formularios: totalFormularios,
          respuestas: totalRespuestas,
          usuarios: totalUsuarios,
          storage: empresa.usados?.storage || 0
        },
        limites: empresa.plan_config?.limites || {},
        usados: empresa.usados || {},
        actividad: {
          respuestasPorMes: respuestasPorMes.map(r => {
            const date = new Date(r.mes);
            return {
              mes: `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`,
              count: parseInt(r.count)
            };
          })
        }
      }
    });
  } catch (error) {
    console.error('Error en getEmpresaMetrics:', error);
    res.status(500).json({
      error: 'Error obteniendo métricas',
      detalle: error.message
    });
  }
};

/**
 * PUT /api/empresa
 * Actualizar información de la empresa (branding, contacto)
 */
exports.updateEmpresa = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;
    const { nombre, branding, contacto } = req.body;
    
    console.log('🔍 Intentando actualizar empresa:', empresaId);
    console.log('🔍 Datos recibidos:', { nombre, branding, contacto });

    // Buscar la empresa por ID numérico o slug
    let empresa = null;
    const isNumeric = !isNaN(empresaId) && !isNaN(parseInt(empresaId));
    if (isNumeric) {
      try {
        empresa = await Empresa.findById(empresaId);
      } catch (e) {
        console.warn('Advertencia al buscar empresa por ID numérico en updateEmpresa:', e.message);
      }
    }
    if (!empresa) {
      empresa = await Empresa.findByEmpresaId(empresaId);
    }
    
    if (!empresa) {
      console.log('❌ Empresa no encontrada:', empresaId);
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }

    const updateData = {};
    if (nombre) updateData.nombre = nombre;
    if (branding) updateData.branding = branding;
    if (contacto) updateData.contacto = contacto;
    
    const empresaActualizada = await Empresa.update(empresa.id, updateData);
    
    res.json({
      exito: true,
      mensaje: 'Empresa actualizada exitosamente',
      data: empresaActualizada
    });
    
  } catch (error) {
    console.error('Error en updateEmpresa:', error);
    res.status(500).json({
      error: 'Error actualizando empresa',
      detalle: error.message
    });
  }
};

/**
 * POST /api/empresa/pago
 * Enviar solicitud de pago con comprobante
 */
exports.solicitarPago = async (req, res) => {
  try {
    console.log('🔍 solicitarPago iniciado');
    console.log('   - req.user:', req.user?.email, '| empresaId:', req.user?.empresaId);
    console.log('   - req.body:', Object.keys(req.body));
    console.log('   - req.file:', req.file ? req.file.filename : 'SIN ARCHIVO');
    console.log('   - req.files:', req.files ? 'EXISTE' : 'SIN ARCHIVOS');
    
    const empresaId = req.user.empresaId;
    const userId = req.user.id;
    
    const {
      planId,
      periodo,
      monto,
      metodoPago,
      referenciaBancaria,
      notasSolicitante,
      cuponCodigo
    } = req.body;
    
    console.log('📋 Datos recibidos:');
    console.log('   - planId:', planId);
    console.log('   - periodo:', periodo);
    console.log('   - monto:', monto);
    console.log('   - metodoPago:', metodoPago);
    console.log('   - referenciaBancaria:', referenciaBancaria);
    console.log('   - notasSolicitante:', notasSolicitante);
    console.log('   - cuponCodigo:', cuponCodigo);
    
    // Validar campos obligatorios
    if (!planId || !periodo || !monto) {
      console.error('❌ Campos obligatorios faltantes:', { planId, periodo, monto });
      return res.status(400).json({
        error: 'Faltan campos obligatorios: planId, periodo, monto',
        debug: { planId, periodo, monto }
      });
    }
    
    console.log('🔍 Buscando plan con ID:', planId);
    
    // Verificar que el plan existe
    const plan = await Plan.findById(planId);
    if (!plan) {
      console.error('❌ Plan no encontrado con ID:', planId);
      return res.status(404).json({ 
        error: 'Plan no encontrado',
        debug: { planId, availablePlans: await Plan.find().select('_id nombre') }
      });
    }
    
    console.log('✅ Plan encontrado:', plan.nombre);
    
    // Validar cupón si se proporcionó
    let cuponAplicado = null;
    let montoFinal = monto;
    
    if (cuponCodigo) {
      const validacionCupon = await Cupon.validarCodigo(
        cuponCodigo,
        empresaId,
        planId,
        monto
      );
      
      if (!validacionCupon.valido) {
        return res.status(400).json({
          error: validacionCupon.razon,
          code: 'CUPON_INVALIDO'
        });
      }
      
      cuponAplicado = {
        codigo: validacionCupon.cupon.codigo,
        descuento: validacionCupon.cupon.descuento,
        tipo: validacionCupon.cupon.tipo
      };
      
      montoFinal = monto - validacionCupon.descuentoCalculado;
    }
    
    // Verificar archivo de comprobante
    let comprobanteUrl = null;
    if (req.file) {
      comprobanteUrl = req.file.path.replace(/\\/g, '/');
      const idx = comprobanteUrl.toLowerCase().indexOf('uploads/');
      if (idx !== -1) {
        comprobanteUrl = comprobanteUrl.substring(idx);
      }
    }
    
    if (!comprobanteUrl && metodoPago !== 'tarjeta') {
      return res.status(400).json({
        error: 'Se requiere el comprobante de pago',
        debug: {
          hasFile: !!req.file,
          file: req.file ? req.file.filename : null,
          metodoPago
        }
      });
    }
    
    // Obtener la empresa por ID numérico o slug
    let empresa = null;
    const isNumeric = !isNaN(empresaId) && !isNaN(parseInt(empresaId));
    if (isNumeric) {
      try {
        empresa = await Empresa.findById(empresaId);
      } catch (e) {
        console.warn('Advertencia al buscar empresa por ID numérico en solicitarPago:', e.message);
      }
    }
    if (!empresa) {
      empresa = await Empresa.findByEmpresaId(empresaId);
    }
    
    if (!empresa) {
      return res.status(404).json({
        error: 'Empresa no encontrada',
        debug: { empresaId }
      });
    }
    
    console.log('✅ Empresa encontrada para pago, slug:', empresa.empresa_id);
    
    // Crear solicitud de pago
    const pago = await Pago.create({
      empresaId: empresa.empresa_id,
      planId,
      monto: montoFinal,
      moneda: 'MXN',
      metodoPago: metodoPago || 'transferencia',
      periodo: periodo,
      referenciaBancaria,
      comprobanteUrl,
      notasSolicitante,
      status: 'pendiente',
      metadata: {
        cuponAplicado,
        tipoPago: 'renovacion'
      }
    });
    
    // Si se usó cupón, registrar el uso
    if (cuponAplicado) {
      const cupon = await Cupon.findByCodigo(cuponAplicado.codigo);
      if (cupon) {
        await Cupon.incrementarUso(cupon.id);
      }
    }
    
    res.status(201).json({
      exito: true,
      mensaje: 'Solicitud de pago enviada exitosamente',
      data: {
        pagoId: pago.id,
        status: pago.status,
        montoFinal,
        descuentoAplicado: cuponAplicado ? (monto - montoFinal) : 0,
        comprobanteUrl
      }
    });
    
  } catch (error) {
    console.error('Error en solicitarPago:', error);
    res.status(500).json({
      error: 'Error procesando solicitud de pago',
      detalle: error.message
    });
  }
};

/**
 * GET /api/empresa/pagos
 * Ver historial de pagos de la empresa
 */
exports.getHistorialPagos = async (req, res) => {
  const db = require('../db/knex');
  try {
    console.log('🔍 getHistorialPagos iniciado');
    console.log('   - req.user:', req.user?.email, '| empresaId:', req.user?.empresaId);
    
    const empresaId = req.user.empresaId;
    
    if (!empresaId) {
      console.error('❌ No hay empresaId en req.user');
      return res.status(400).json({
        error: 'No se encontró empresaId del usuario',
        debug: { user: req.user?.email, hasEmpresaId: !!req.user?.empresaId }
      });
    }
    
    console.log('📚 Buscando pagos para empresa:', empresaId);
    
    // Buscar la empresa por ID numérico o slug
    let empresa = null;
    const isNumeric = !isNaN(empresaId) && !isNaN(parseInt(empresaId));
    if (isNumeric) {
      try {
        empresa = await Empresa.findById(empresaId);
      } catch (e) {
        console.warn('Advertencia al buscar empresa por ID numérico en getHistorialPagos:', e.message);
      }
    }
    if (!empresa) {
      empresa = await Empresa.findByEmpresaId(empresaId);
    }
    
    if (!empresa) {
      console.error('❌ Empresa no encontrada con empresaId:', empresaId);
      return res.status(404).json({
        error: 'Empresa no encontrada',
        debug: { empresaId }
      });
    }
    
    console.log('✅ Empresa encontrada, slug:', empresa.empresa_id);
    
    // Buscar pagos usando el slug de la empresa
    const pagos = await db('pagos')
      .where({ empresa_id: empresa.empresa_id })
      .orderBy('fecha_peticion', 'desc');
    
    console.log('✅ Pagos encontrados:', pagos.length);
    
    // Formatear pagos para compatibilidad con el frontend
    const formattedPagos = await Promise.all(pagos.map(async (p) => {
      const plan = p.plan_id ? await db('planes').where({ id: p.plan_id }).first() : null;
      const revisor = p.p_revisado_por ? await db('users').where({ id: p.p_revisado_por }).first() : null;
      
      return {
        _id: p.id,
        id: p.id,
        empresaId: {
          _id: empresa.empresa_id,
          nombre: empresa.nombre,
          slug: empresa.empresa_id
        },
        planId: p.plan_id ? {
          _id: p.plan_id,
          nombre: plan ? plan.nombre : 'Plan Desconocido'
        } : null,
        revisadoPor: p.revisado_por ? {
          _id: p.revisado_por,
          nombre: revisor ? revisor.nombre : 'Usuario',
          email: revisor ? revisor.email : ''
        } : null,
        metodo: p.metodo,
        monto: parseFloat(p.monto),
        moneda: p.moneda,
        periodo: p.periodo,
        referenciaExterna: p.referencia_externa,
        referenciaBancaria: p.referencia_externa, // Duplicar para compatibilidad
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
      data: formattedPagos
    });
    
  } catch (error) {
    console.error('❌ Error en getHistorialPagos:', error);
    res.status(500).json({
      error: 'Error obteniendo historial de pagos',
      detalle: error.message
    });
  }
};

/**
 * POST /api/empresa/upgrade
 * Solicitar upgrade/downgrade de plan
 */
exports.solicitarUpgrade = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;
    const { nuevoPlanId } = req.body;

    // Buscar la empresa por ID numérico o slug
    let empresa = null;
    const isNumeric = !isNaN(empresaId) && !isNaN(parseInt(empresaId));
    if (isNumeric) {
      try {
        empresa = await Empresa.findById(empresaId);
      } catch (e) {
        console.warn('Advertencia al buscar empresa por ID numérico en solicitarUpgrade:', e.message);
      }
    }
    if (!empresa) {
      empresa = await Empresa.findByEmpresaId(empresaId);
    }

    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }

    const nuevoPlan = await Plan.findById(nuevoPlanId);
    if (!nuevoPlan) {
      return res.status(404).json({ error: 'Plan no encontrado' });
    }

    const planActual = typeof empresa.plan_config === 'string'
      ? JSON.parse(empresa.plan_config)
      : (empresa.plan_config || {});

    const esUpgrade = nuevoPlan.precioMensual > (planActual?.precio || 0);

    if (!esUpgrade) {
      const [usuariosCount, formulariosCount] = await Promise.all([
        User.countByEmpresa(empresa.empresa_id),
        Formulario.countByEmpresa(empresa.empresa_id)
      ]);

      const maxUsuarios = nuevoPlan.limites?.usuarios || 5;
      const maxFormularios = nuevoPlan.limites?.formularios || 10;

      if (usuariosCount > maxUsuarios) {
        return res.status(400).json({
          error: 'No puede cambiar a este plan. Tiene más usuarios que el límite permitido.',
          usuariosActuales: usuariosCount,
          limiteNuevo: maxUsuarios
        });
      }

      if (formulariosCount > maxFormularios) {
        return res.status(400).json({
          error: 'No puede cambiar a este plan. Tiene más formularios que el límite permitido.',
          formulariosActuales: formulariosCount,
          limiteNuevo: maxFormularios
        });
      }
    }

    const planConfig = {
      id: nuevoPlan.id,
      nombre: nuevoPlan.nombre,
      precio: nuevoPlan.precioMensual,
      limites: {
        usuarios: nuevoPlan.limites?.usuarios || 5,
        formularios: nuevoPlan.limites?.formularios || 10,
        storage: nuevoPlan.limites?.storage || 100,
        respuestas: nuevoPlan.limites?.respuestas || 1000
      }
    };

    await Empresa.update(empresa.id, { plan: planConfig });

    res.json({
      exito: true,
      mensaje: `Plan actualizado exitosamente a ${nuevoPlan.nombre}`,
      data: {
        planAnterior: planActual?.nombre || 'N/A',
        planNuevo: nuevoPlan.nombre,
        tipoCambio: esUpgrade ? 'upgrade' : 'downgrade',
        nuevosLimites: planConfig.limites
      }
    });

  } catch (error) {
    console.error('Error en solicitarUpgrade:', error);
    res.status(500).json({
      error: 'Error actualizando plan',
      detalle: error.message
    });
  }
};

// ==================== GRUPOS ====================

/**
 * POST /api/grupos
 * Crear un nuevo grupo
 */
exports.crearGrupo = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;
    const userId = req.user.id;
    
    const { nombre, descripcion, color, icono, usuariosIniciales } = req.body;
    
    if (!nombre) {
      return res.status(400).json({ error: 'El nombre del grupo es obligatorio' });
    }
    
    // Verificar que los usuarios pertenezcan a la empresa
    if (usuariosIniciales && usuariosIniciales.length > 0) {
      const usuariosValidos = await User.find({
        _id: { $in: usuariosIniciales },
        empresaId
      });
      
      if (usuariosValidos.length !== usuariosIniciales.length) {
        return res.status(400).json({
          error: 'Algunos usuarios no pertenecen a esta empresa'
        });
      }
    }
    
    // Preparar array de usuarios
    const usuariosArray = (usuariosIniciales || []).map(uid => ({
      usuarioId: uid,
      rolEnGrupo: 'miembro',
      agregadoPor: userId
    }));
    
    const grupo = new Grupo({
      nombre,
      descripcion,
      empresaId,
      color: color || '#6c757d',
      icono: icono || 'users',
      usuarios: usuariosArray,
      formulariosAsignados: [],
      creadoPor: userId
    });
    
    await grupo.save();
    
    res.status(201).json({
      exito: true,
      mensaje: 'Grupo creado exitosamente',
      data: grupo
    });
    
  } catch (error) {
    console.error('Error en crearGrupo:', error);
    res.status(500).json({
      error: 'Error creando grupo',
      detalle: error.message
    });
  }
};

/**
 * GET /api/grupos
 * Listar grupos de la empresa
 */
exports.getGrupos = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;
    
    const grupos = await Grupo.findByEmpresa(empresaId);
    
    res.json({
      exito: true,
      data: grupos
    });
    
  } catch (error) {
    console.error('Error en getGrupos:', error);
    res.status(500).json({
      error: 'Error obteniendo grupos',
      detalle: error.message
    });
  }
};

/**
 * PATCH /api/grupos/:id/usuarios
 * Agregar usuario a un grupo
 */
exports.agregarUsuarioAGrupo = async (req, res) => {
  try {
    const { id } = req.params;
    const { usuarioId } = req.body;
    const userId = req.user.id;
    
    const grupo = await Grupo.findOne({
      _id: id,
      empresaId: req.user.empresaId
    });
    
    if (!grupo) {
      return res.status(404).json({ error: 'Grupo no encontrado' });
    }
    
    // Verificar que el usuario existe y pertenece a la empresa
    const usuario = await User.findOne({
      _id: usuarioId,
      empresaId: req.user.empresaId
    });
    
    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado o no pertenece a esta empresa'
      });
    }
    
    await grupo.agregarUsuario(usuarioId, userId);
    
    res.json({
      exito: true,
      mensaje: 'Usuario agregado al grupo exitosamente'
    });
    
  } catch (error) {
    console.error('Error en agregarUsuarioAGrupo:', error);
    res.status(500).json({
      error: error.message || 'Error agregando usuario al grupo'
    });
  }
};

/**
 * DELETE /api/grupos/:id/usuarios/:usuarioId
 * Remover usuario de un grupo
 */
exports.removerUsuarioDeGrupo = async (req, res) => {
  try {
    const { id, usuarioId } = req.params;
    
    const grupo = await Grupo.findOne({
      _id: id,
      empresaId: req.user.empresaId
    });
    
    if (!grupo) {
      return res.status(404).json({ error: 'Grupo no encontrado' });
    }
    
    await grupo.removerUsuario(usuarioId);
    
    res.json({
      exito: true,
      mensaje: 'Usuario removido del grupo exitosamente'
    });
    
  } catch (error) {
    console.error('Error en removerUsuarioDeGrupo:', error);
    res.status(500).json({
      error: error.message || 'Error removiendo usuario del grupo'
    });
  }
};

/**
 * POST /api/grupos/:id/formularios
 * Asignar formulario a un grupo
 */
exports.asignarFormularioAGrupo = async (req, res) => {
  try {
    const { id } = req.params;
    const { formularioId, fechaVencimiento } = req.body;
    const userId = req.user.id;
    
    const grupo = await Grupo.findOne({
      _id: id,
      empresaId: req.user.empresaId
    });
    
    if (!grupo) {
      return res.status(404).json({ error: 'Grupo no encontrado' });
    }
    
    // Verificar que el formulario existe y pertenece a la empresa
    const formulario = await Formulario.findOne({
      _id: formularioId,
      empresaId: req.user.empresaId
    });
    
    if (!formulario) {
      return res.status(404).json({
        error: 'Formulario no encontrado o no pertenece a esta empresa'
      });
    }
    
    await grupo.asignarFormulario(formularioId, userId, fechaVencimiento);
    
    res.json({
      exito: true,
      mensaje: 'Formulario asignado al grupo exitosamente'
    });
    
  } catch (error) {
    console.error('Error en asignarFormularioAGrupo:', error);
    res.status(500).json({
      error: error.message || 'Error asignando formulario al grupo'
    });
  }
};

/**
 * GET /api/empresa/empleados
 * Devuelve lista de empleados activos de la empresa del gerente.
 * Usado por el constructor de formularios para el selector de asignación.
 */
exports.getUsuariosEmpleados = async (req, res) => {
  const db = require('../db/knex');
  try {
    const empresaId = req.user.empresaId;

    const empleados = await db('users')
      .where('empresa_id', empresaId)
      .where('rol', 'empleado')
      .where('is_active', true)
      .select('id', 'nombre', 'email', 'foto_url')
      .orderBy('nombre', 'asc');

    res.json({
      exito: true,
      data: empleados.map(u => ({
        id: u.id,
        nombre: u.nombre,
        email: u.email,
        fotoUrl: u.foto_url || null
      }))
    });
  } catch (error) {
    console.error('Error en getUsuariosEmpleados:', error);
    res.status(500).json({ error: 'Error obteniendo empleados' });
  }
};
