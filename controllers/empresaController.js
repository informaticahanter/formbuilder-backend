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
        usado: parseFloat((isPostgres ? empresa.usados_storage : empresa.usados?.storage || 0).toFixed(2)),
        limite: limites.storage,
        disponible: parseFloat((limites.storage - (isPostgres ? empresa.usados_storage : empresa.usados?.storage || 0)).toFixed(2)),
        porcentaje: Math.round(((isPostgres ? empresa.usados_storage : empresa.usados?.storage || 0) / limites.storage) * 100),
        alerta: (empresa.usados?.storage || 0) >= limites.storage * 0.9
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
    
    // Cambiado de findById a findOne buscando por empresaId (slug)
    const empresa = await Empresa.findOne({ empresaId })
      .select('-isDeleted -deletedAt');
    
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    res.json({
      exito: true,
      data: empresa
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
  try {
    const empresaId = req.user.empresaId;
    const Formulario = require('../models/Formulario');
    const Respuesta = require('../models/Respuesta');
    const User = require('../models/User');
    
    const empresa = await Empresa.findOne({ empresaId });
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    // Obtener métricas en paralelo
    const [totalFormularios, totalRespuestas, totalUsuarios, respuestasPorMes] = await Promise.all([
      Formulario.countDocuments({ empresaId }),
      Respuesta.countDocuments({ empresaId }),
      User.countDocuments({ empresaId }),
      Respuesta.aggregate([
        { $match: { empresaId } },
        {
          $group: {
            _id: {
              year: { $year: '$fechaEnvio' },
              month: { $month: '$fechaEnvio' }
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 6 }
      ])
    ]);
    
    res.json({
      exito: true,
      data: {
        empresa: {
          nombre: empresa.nombre,
          status: empresa.status,
          plan: empresa.plan
        },
        totales: {
          formularios: totalFormularios,
          respuestas: totalRespuestas,
          usuarios: totalUsuarios,
          storage: empresa.usados?.storage || 0
        },
        limites: empresa.plan?.limites || {},
        usados: empresa.usados || {},
        actividad: {
          respuestasPorMes: respuestasPorMes.map(r => ({
            mes: `${r._id.year}-${r._id.month.toString().padStart(2, '0')}`,
            count: r.count
          }))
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
    // CAMBIO: Se usa req.user.empresaId para encontrar la empresa por slug
    const empresaId = req.user.empresaId;
    const { nombre, branding, contacto } = req.body;
    
    console.log('🔍 Intentando actualizar empresa:', empresaId);
    console.log('🔍 Datos recibidos:', { nombre, branding, contacto });

    const updateData = {};
    if (nombre) updateData.nombre = nombre;
    if (branding) updateData.branding = branding;
    if (contacto) updateData.contacto = contacto;
    
    // Cambiado de findByIdAndUpdate a findOneAndUpdate usando empresaId
    const empresa = await Empresa.findOneAndUpdate(
      { empresaId },
      { $set: updateData },
      { new: true, runValidators: true }
    );
    
    if (!empresa) {
      console.log('❌ Empresa no encontrada:', empresaId);
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }
    
    res.json({
      exito: true,
      mensaje: 'Empresa actualizada exitosamente',
      data: empresa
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
      comprobanteUrl = req.file.path;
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
    
    // Obtener ObjectId de la empresa
    const Empresa = require('../models/Empresa');
    const empresa = await Empresa.findOne({ empresaId });
    
    if (!empresa) {
      return res.status(404).json({
        error: 'Empresa no encontrada',
        debug: { empresaId }
      });
    }
    
    console.log('✅ Empresa encontrada para pago, ObjectId:', empresa._id);
    
    // Crear solicitud de pago
    const pago = new Pago({
      empresaId: empresa._id, // Usar ObjectId no string
      planId,
      monto: montoFinal,
      moneda: 'MXN',
      tipoPago: 'renovacion',
      periodo: {
        tipo: periodo,
        meses: periodo === 'anual' ? 12 : 1
      },
      cuponAplicado,
      metodoPago: metodoPago || 'transferencia',
      referenciaBancaria,
      comprobanteUrl,
      notasSolicitante,
      status: 'pendiente',
      fechaPeticion: new Date()
    });
    
    await pago.save();
    
    // Si se usó cupón, registrar el uso
    if (cuponAplicado) {
      const cupon = await Cupon.findOne({ codigo: cuponAplicado.codigo });
      if (cupon) {
        await cupon.usar(empresaId);
      }
    }
    
    res.status(201).json({
      exito: true,
      mensaje: 'Solicitud de pago enviada exitosamente',
      data: {
        pagoId: pago._id,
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
    
    // PRIMERO: Buscar la empresa para obtener su ObjectId
    const Empresa = require('../models/Empresa');
    const empresa = await Empresa.findOne({ empresaId }); // empresaId es el slug/string
    
    if (!empresa) {
      console.error('❌ Empresa no encontrada con empresaId:', empresaId);
      return res.status(404).json({
        error: 'Empresa no encontrada',
        debug: { empresaId }
      });
    }
    
    console.log('✅ Empresa encontrada, ObjectId:', empresa._id);
    
    // SEGUNDO: Buscar pagos usando el ObjectId de la empresa
    const pagos = await Pago.find({ empresaId: empresa._id })
      .populate('planId', 'nombre')
      .populate('revisadoPor', 'nombre')
      .sort({ fechaPeticion: -1 });
    
    console.log('✅ Pagos encontrados:', pagos.length);
    
    res.json({
      exito: true,
      data: pagos
    });
    
  } catch (error) {
    console.error('❌ Error en getHistorialPagos:', error);
    console.error('   - Stack:', error.stack);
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

    const empresa = await Empresa.findOne({ empresaId });
    if (!empresa) {
      return res.status(404).json({ error: 'Empresa no encontrada' });
    }

    const nuevoPlan = await Plan.findById(nuevoPlanId);
    if (!nuevoPlan) {
      return res.status(404).json({ error: 'Plan no encontrado' });
    }

    const planActual = empresa.plan;
    const esUpgrade = nuevoPlan.precioMensual > (planActual?.precio || 0);

    if (!esUpgrade) {
      const [usuariosCount, formulariosCount] = await Promise.all([
        User.countDocuments({ empresaId }),
        Formulario.countDocuments({ empresaId })
      ]);

      if (usuariosCount > nuevoPlan.caracteristicas.maxUsuarios) {
        return res.status(400).json({
          error: 'No puede cambiar a este plan. Tiene más usuarios que el límite permitido.',
          usuariosActuales: usuariosCount,
          limiteNuevo: nuevoPlan.caracteristicas.maxUsuarios
        });
      }

      if (formulariosCount > nuevoPlan.caracteristicas.maxFormularios) {
        return res.status(400).json({
          error: 'No puede cambiar a este plan. Tiene más formularios que el límite permitido.',
          formulariosActuales: formulariosCount,
          limiteNuevo: nuevoPlan.caracteristicas.maxFormularios
        });
      }
    }

    empresa.plan = {
      id: nuevoPlanId,
      nombre: nuevoPlan.nombre,
      precio: nuevoPlan.precioMensual,
      limites: {
        usuarios: nuevoPlan.caracteristicas.maxUsuarios,
        formularios: nuevoPlan.caracteristicas.maxFormularios,
        storage: (nuevoPlan.caracteristicas.almacenamientoGB || 1) * 1024,
        respuestas: nuevoPlan.caracteristicas.maxRespuestas || 1000
      }
    };

    await empresa.save();

    res.json({
      exito: true,
      mensaje: `Plan actualizado exitosamente a ${nuevoPlan.nombre}`,
      data: {
        planAnterior: planActual?.nombre || 'N/A',
        planNuevo: nuevoPlan.nombre,
        tipoCambio: esUpgrade ? 'upgrade' : 'downgrade',
        nuevosLimites: {
          usuarios: nuevoPlan.caracteristicas.maxUsuarios,
          formularios: nuevoPlan.caracteristicas.maxFormularios,
          almacenamiento: nuevoPlan.caracteristicas.almacenamientoGB
        }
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
