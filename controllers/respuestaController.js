require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/respuestaController.js - Controlador de Respuestas (Contrato v1.0)
// VERSIÓN POSTGRES PURA - Migración Completa
const Respuesta = require('../models-pg/Respuesta');
const Formulario = require('../models-pg/Formulario');
const Empresa = require('../models-pg/Empresa');

function getModels() {
  return {
    Respuesta,
    Formulario,
    Empresa,
    isPostgres: true
  };
}

const fs = require('fs');
const path = require('path');

// Helper: Generar nombre de archivo único
const generarNombreArchivo = (campoId, originalName) => {
  const timestamp = Date.now();
  const extension = path.extname(originalName);
  return `${campoId}_${timestamp}${extension}`;
};

// POST /api/respuestas - Crear respuesta con archivos (CRÍTICO: Contrato v1.0)
exports.crearRespuesta = async (req, res) => {
  try {
    // 1. Extraer metadatos del FormData
    const { empresaId, formularioId, formulario_id, datos } = req.body;
    let formularioIdNorm = formularioId || formulario_id;

    // Normalizar si viene como string "undefined" o "null" o vacío
    if (formularioIdNorm === 'undefined' || formularioIdNorm === 'null' || !formularioIdNorm) {
      formularioIdNorm = null;
    }

    const { Respuesta, isPostgres } = getModels();
    const usuarioId = req.user._id || req.user.id;

    console.log('📥 Creando respuesta:', { empresaId, formularioIdNorm, usuarioId });

    // Validaciones
    if (!empresaId || !formularioIdNorm || !datos) {
      return res.status(400).json({
        error: 'Faltan campos requeridos: empresaId, formularioId, datos',
        code: 'MISSING_FIELDS'
      });
    }

    // Validar tipo de dato si es Postgres
    if (isPostgres) {
      const parsedId = Number(formularioIdNorm);
      if (isNaN(parsedId)) {
        return res.status(400).json({
          error: 'El ID de formulario no es válido (debe ser numérico)',
          code: 'INVALID_FORMULARIO_ID'
        });
      }
      formularioIdNorm = parsedId;
    }

    // 2. Parsear datos JSON
    let datosParseados;
    try {
      datosParseados = typeof datos === 'string' ? JSON.parse(datos) : datos;
    } catch (e) {
      return res.status(400).json({
        error: 'El campo "datos" debe ser un JSON válido',
        code: 'INVALID_JSON'
      });
    }

    // 3. Verificar que el formulario existe y pertenece a la empresa
    let formulario;
    
    if (isPostgres) {
        formulario = await Formulario.findById(formularioIdNorm);
        if (!formulario || formulario.empresa_id !== empresaId || !formulario.activo) {
        return res.status(404).json({
          error: 'Formulario no encontrado o inactivo',
          code: 'FORMULARIO_NOT_FOUND'
        });
      }
    } else {
        formulario = await Formulario.findOne({
          _id: formularioIdNorm,
          empresaId,
          activo: true
        });
    }

    if (!formulario) {
      return res.status(404).json({
        error: 'Formulario no encontrado o inactivo',
        code: 'FORMULARIO_NOT_FOUND'
      });
    }

    // 🔒 Control de visibilidad/asignación para empleados
    if (req.user.rol === 'empleado' && formulario.empresa_id !== 'sistema') {
      let asig = formulario.asignacion;
      if (typeof asig === 'string') {
        try {
          asig = JSON.parse(asig);
        } catch (e) {
          asig = null;
        }
      }
      asig = asig || { tipo: 'empresa', usuariosIds: [] };
      
      if (asig.tipo === 'usuarios') {
        if (!Array.isArray(asig.usuariosIds) || !asig.usuariosIds.includes(Number(usuarioId))) {
          return res.status(403).json({
            error: 'No tienes permitido enviar respuestas a este formulario',
            code: 'ACCESO_DENEGADO'
          });
        }
      } else if (asig.tipo !== 'empresa') {
        return res.status(403).json({
          error: 'No tienes permitido enviar respuestas a este formulario',
          code: 'ACCESO_DENEGADO'
        });
      }
    }

    // 4. Procesar archivos (si existen)
    const archivosProcesados = [];
    const datosFinales = { ...datosParseados };

    if (req.files && req.files.length > 0) {
      // Obtener nombre de carpeta de empresa de forma segura
      // Prioridad: slug > empresa_id del modelo > empresaId del body
      let nombreEmpresaFolder = empresaId;
      if (req.empresa) {
        nombreEmpresaFolder = req.empresa.slug || req.empresa.empresa_id || empresaId;
      }
      // Sanitizar nombre de carpeta (solo alfanuméricos, guiones y underscores)
      nombreEmpresaFolder = String(nombreEmpresaFolder).replace(/[^a-zA-Z0-9_\-]/g, '_');

      const folderUsuario = String(usuarioId);
      const folderFormulario = String(formularioIdNorm);

      // Crear directorio con la jerarquía absoluta: uploads/nombreempresa/usuarioId/formularioId/
      const absoluteDirBase = path.join(__dirname, '..', 'uploads', nombreEmpresaFolder, folderUsuario, folderFormulario);
      if (!fs.existsSync(absoluteDirBase)) {
        fs.mkdirSync(absoluteDirBase, { recursive: true });
      }

      // Procesar cada archivo
      req.files.forEach(file => {
        const campoId = file.fieldname;
        const nombreArchivo = generarNombreArchivo(campoId, file.originalname);
        const rutaFinal = path.join(absoluteDirBase, nombreArchivo);

        // Mover archivo de carpeta temporal al destino final
        fs.renameSync(file.path, rutaFinal);

        // Ruta relativa uniforme para BD (usar / como separador para compatibilidad web)
        const rutaRelativa = `uploads/${nombreEmpresaFolder}/${folderUsuario}/${folderFormulario}/${nombreArchivo}`;

        // Determinar tipo de archivo
        let tipoArchivo = 'adjunto';
        if (file.mimetype.startsWith('image/')) tipoArchivo = 'foto';
        else if (file.mimetype.startsWith('video/')) tipoArchivo = 'video';

        // Guardar en array de archivos
        archivosProcesados.push({
          campoId,
          path: rutaRelativa,
          tipo: tipoArchivo,
          originalName: file.originalname,
          mimetype: file.mimetype,
          size: file.size
        });

        // Actualizar datos: asignar ruta al campo correspondiente
        datosFinales[campoId] = rutaRelativa;

        console.log(`✅ Archivo procesado: ${campoId} -> ${rutaRelativa}`);
      });
    }

    // 5. Crear respuesta en BD
    let nuevaRespuesta;
    
    if (isPostgres) {
      // PostgreSQL create
      nuevaRespuesta = await Respuesta.create({
        formularioId: formularioIdNorm,
        empresaId: empresaId,
        usuarioId: usuarioId,
        datos: datosFinales,
        archivos: archivosProcesados,
        fechaEnvio: new Date()
      });
    } else {
      // MongoDB create (código original)
      nuevaRespuesta = new Respuesta({
        formularioId: formularioIdNorm,
        empresaId,
        usuarioId,
        datos: datosFinales,
        archivos: archivosProcesados,
        fechaEnvio: new Date()
      });
      await nuevaRespuesta.save();
    }

    // 6. Incrementar contador de respuestas de la empresa
    const empresa = await Empresa.findByEmpresaId(empresaId);
    if (empresa) {
      if (isPostgres) {
        await Empresa.incrementarUsado(empresaId, 'respuestas');
        // Calcular storage usado por archivos
        const storageUsado = archivosProcesados.reduce((total, arch) => total + arch.size, 0);
        if (storageUsado > 0) {
          await Empresa.incrementarUsado(empresaId, 'storage', Math.ceil(storageUsado / (1024 * 1024))); // Convertir a MB
        }
      } else {
        await empresa.incrementarContador('respuestas');
        // Calcular storage usado por archivos
        const storageUsado = archivosProcesados.reduce((total, arch) => total + arch.size, 0);
        if (storageUsado > 0) {
          await empresa.incrementarContador('storage', Math.ceil(storageUsado / (1024 * 1024))); // Convertir a MB
        }
      }
    }

    const respuestaId = isPostgres ? nuevaRespuesta.id : nuevaRespuesta._id;
    console.log('✅ Respuesta creada:', respuestaId);

    res.status(201).json({
      exito: true,
      mensaje: 'Respuesta enviada exitosamente',
      data: {
        _id: respuestaId,
        formularioId: isPostgres ? nuevaRespuesta.formulario_id : nuevaRespuesta.formularioId,
        fechaEnvio: isPostgres ? nuevaRespuesta.fecha_envio : nuevaRespuesta.fechaEnvio,
        archivosSubidos: archivosProcesados.length
      }
    });

  } catch (error) {
    console.error('❌ Error en crearRespuesta:', error);
    res.status(500).json({
      error: 'Error al guardar la respuesta',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

// GET /api/respuestas - Listar respuestas
exports.listarRespuestas = async (req, res) => {
  try {
    const { formularioId, empresaId } = req.query;
    const userEmpresaId = req.user.empresaId;
    const { isPostgres } = getModels();

    let respuestas;

    if (isPostgres) {
      const db = require('../db/knex');
      let query = db('respuestas as r')
        .select(
          'r.id',
          'r.formulario_id',
          'f.titulo as formulario_titulo',
          'f.campos as formulario_campos',
          'r.usuario_id',
          'u.nombre as usuario_nombre',
          'u.email as usuario_email',
          'u.foto_url as usuario_foto_url',
          'u.rol as usuario_rol',
          'r.datos',
          'r.archivos',
          'r.fecha_envio',
          'r.estado'
        )
        .leftJoin('formularios as f', 'f.id', 'r.formulario_id')
        .leftJoin('users as u', 'u.id', 'r.usuario_id');

      // Filtro de empresa
      if (req.user.rol !== 'superadmin') {
        query = query.where('r.empresa_id', userEmpresaId);
      } else if (empresaId) {
        query = query.where('r.empresa_id', empresaId);
      }

      // Filtro de formulario
      if (formularioId) {
        const parsedFormId = Number(formularioId);
        if (!isNaN(parsedFormId)) {
          query = query.where('r.formulario_id', parsedFormId);
        }
      }

      query = query.orderBy('r.fecha_envio', 'desc');

      const rows = await query;

      respuestas = rows.map(r => ({
        _id: r.id,
        id: r.id,
        empresaId: req.user.rol !== 'superadmin' ? userEmpresaId : (empresaId || ''),
        formularioId: {
          _id: r.formulario_id,
          id: r.formulario_id,
          titulo: r.formulario_titulo || 'Formulario',
          campos: typeof r.formulario_campos === 'string' ? JSON.parse(r.formulario_campos) : (r.formulario_campos || [])
        },
        usuarioId: {
          _id: r.usuario_id,
          id: r.usuario_id,
          nombre: r.usuario_nombre || 'Usuario',
          email: r.usuario_email || '',
          fotoUrl: r.usuario_foto_url || '',
          rol: r.usuario_rol || 'empleado'
        },
        datos: typeof r.datos === 'string' ? JSON.parse(r.datos) : (r.datos || {}),
        archivos: typeof r.archivos === 'string' ? JSON.parse(r.archivos) : (r.archivos || []),
        fechaEnvio: r.fecha_envio,
        estado: r.estado
      }));
    } else {
      // Construir filtro MongoDB
      const filtro = {};
      if (req.user.rol !== 'superadmin') {
        filtro.empresaId = userEmpresaId;
      } else if (empresaId) {
        filtro.empresaId = empresaId;
      }

      if (formularioId) filtro.formularioId = formularioId;

      respuestas = await Respuesta.find(filtro)
        .populate('usuarioId', 'nombre email fotoUrl')
        .populate('formularioId', 'titulo')
        .sort({ fechaEnvio: -1 });
    }

    res.json({
      exito: true,
      count: respuestas.length,
      data: respuestas
    });
  } catch (error) {
    console.error('Error en listarRespuestas:', error);
    res.status(500).json({
      error: 'Error al obtener respuestas',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

// GET /api/respuestas/:id - Obtener respuesta específica
exports.obtenerRespuesta = async (req, res) => {
  try {
    const { id } = req.params;
    const empresaId = req.user.empresaId;
    const { Respuesta, isPostgres } = getModels();

    let respuesta;

    if (isPostgres) {
      const parsedId = Number(id);
      if (isNaN(parsedId)) {
        return res.status(400).json({
          error: 'ID de respuesta no válido',
          code: 'INVALID_ID'
        });
      }

      const db = require('../db/knex');
      let query = db('respuestas as r')
        .select(
          'r.id',
          'r.formulario_id',
          'f.titulo as formulario_titulo',
          'f.campos as formulario_campos',
          'r.usuario_id',
          'u.nombre as usuario_nombre',
          'u.email as usuario_email',
          'u.foto_url as usuario_foto_url',
          'u.rol as usuario_rol',
          'r.datos',
          'r.archivos',
          'r.fecha_envio',
          'r.estado'
        )
        .leftJoin('formularios as f', 'f.id', 'r.formulario_id')
        .leftJoin('users as u', 'u.id', 'r.usuario_id')
        .where('r.id', parsedId);

      if (req.user.rol !== 'superadmin') {
        query = query.where('r.empresa_id', empresaId);
      }

      const row = await query.first();
      if (!row) {
        return res.status(404).json({
          error: 'Respuesta no encontrada',
          code: 'RESPUESTA_NOT_FOUND'
        });
      }

      respuesta = {
        _id: row.id,
        id: row.id,
        empresaId: row.empresa_id,
        formularioId: {
          _id: row.formulario_id,
          id: row.formulario_id,
          titulo: row.formulario_titulo || 'Formulario',
          campos: typeof row.formulario_campos === 'string' ? JSON.parse(row.formulario_campos) : (row.formulario_campos || [])
        },
        usuarioId: {
          _id: row.usuario_id,
          id: row.usuario_id,
          nombre: row.usuario_nombre || 'Usuario',
          email: row.usuario_email || '',
          fotoUrl: row.usuario_foto_url || '',
          rol: row.usuario_rol || 'empleado'
        },
        datos: typeof row.datos === 'string' ? JSON.parse(row.datos) : (row.datos || {}),
        archivos: typeof row.archivos === 'string' ? JSON.parse(row.archivos) : (row.archivos || []),
        fechaEnvio: row.fecha_envio,
        estado: row.estado
      };
    } else {
      const filtro = { _id: id };
      if (req.user.rol !== 'superadmin') {
        filtro.empresaId = empresaId;
      }

      respuesta = await Respuesta.findOne(filtro)
        .populate('usuarioId', 'nombre email fotoUrl')
        .populate('formularioId');
    }

    if (!respuesta) {
      return res.status(404).json({
        error: 'Respuesta no encontrada',
        code: 'RESPUESTA_NOT_FOUND'
      });
    }

    res.json({
      exito: true,
      data: respuesta
    });
  } catch (error) {
    console.error('Error en obtenerRespuesta:', error);
    res.status(500).json({
      error: 'Error al obtener respuesta',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

// DELETE /api/respuestas/:id - Eliminar respuesta
exports.eliminarRespuesta = async (req, res) => {
  try {
    const { id } = req.params;
    const empresaId = req.user.empresaId;
    const rol = req.user.rol;
    const { Respuesta, isPostgres } = getModels();

    let respuesta;

    if (isPostgres) {
      const parsedId = Number(id);
      if (isNaN(parsedId)) {
        return res.status(400).json({
          error: 'ID de respuesta no válido',
          code: 'INVALID_ID'
        });
      }
      respuesta = await Respuesta.findById(parsedId);
      if (respuesta && respuesta.empresa_id !== empresaId && rol !== 'superadmin') {
        respuesta = null;
      }
    } else {
      const filtro = { _id: id };
      if (rol !== 'superadmin') {
        filtro.empresaId = empresaId;
      }
      respuesta = await Respuesta.findOne(filtro);
    }

    if (!respuesta) {
      return res.status(404).json({
        error: 'Respuesta no encontrada',
        code: 'RESPUESTA_NOT_FOUND'
      });
    }

    // Solo gerente, superadmin o el creador pueden eliminar
    const usuarioIdStr = req.user._id ? req.user._id.toString() : req.user.id.toString();
    const creadorIdStr = isPostgres 
      ? (respuesta.usuario_id || '').toString() 
      : (respuesta.usuarioId || '').toString();

    const puedeEliminar = rol === 'superadmin' ||
                         rol === 'gerente' ||
                         creadorIdStr === usuarioIdStr;

    if (!puedeEliminar) {
      return res.status(403).json({
        error: 'No tienes permiso para eliminar esta respuesta',
        code: 'ACCESS_DENIED'
      });
    }

    // Eliminar archivos físicos
    if (respuesta.archivos && respuesta.archivos.length > 0) {
      const fs = require('fs');
      respuesta.archivos.forEach(archivo => {
        try {
          if (fs.existsSync(archivo.path)) {
            fs.unlinkSync(archivo.path);
          }
        } catch (e) {
          console.warn('No se pudo eliminar archivo:', archivo.path);
        }
      });
    }

    if (isPostgres) {
      await Respuesta.delete(respuesta.id);
    } else {
      await respuesta.deleteOne();
    }

    res.json({
      exito: true,
      mensaje: 'Respuesta eliminada exitosamente'
    });
  } catch (error) {
    console.error('Error en eliminarRespuesta:', error);
    res.status(500).json({
      error: 'Error al eliminar respuesta',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};
