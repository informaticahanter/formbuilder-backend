require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/formController.js - Controlador de Formularios (Contrato v1.0)
// VERSIÓN POSTGRES PURA - Migración Completa
const Formulario = require('../models-pg/Formulario');
const Respuesta = require('../models-pg/Respuesta');
const User = require('../models-pg/User');
const Grupo = require('../models-pg/Grupo');
const Empresa = require('../models-pg/Empresa');

const fs = require('fs');
const path = require('path');

// Helper para obtener modelos según feature flag
function getModels() {
  return {
    Formulario,
    Respuesta,
    User,
    Grupo,
    Empresa,
    isPostgres: true
  };
}

// POST /api/formularios - Crear formulario
exports.crearFormulario = async (req, res) => {
  try {
    const { titulo, descripcion, campos, esPlantilla, categoria, asignacion } = req.body;
    const empresaId = req.user.empresaId;

    // Normalizar asignacion: default = toda la empresa
    const asignacionFinal = {
      tipo: asignacion?.tipo === 'usuarios' ? 'usuarios' : 'empresa',
      usuariosIds: asignacion?.tipo === 'usuarios'
        ? (Array.isArray(asignacion.usuariosIds) ? asignacion.usuariosIds.map(Number) : [])
        : []
    };
    
    // Validaciones básicas
    if (!titulo || titulo.trim().length === 0) {
      return res.status(400).json({
        error: "El título del formulario es requerido",
        code: "TITULO_REQUERIDO"
      });
    }

    if (!campos || !Array.isArray(campos) || campos.length === 0) {
      return res.status(400).json({
        error: "Los campos del formulario son requeridos",
        code: "CAMPOS_REQUERIDOS"
      });
    }

    // 🔒 Validaciones de seguridad para plantillas
    if (esPlantilla) {
      // Solo SuperAdmin puede crear plantillas
      if (req.user.rol !== 'superadmin') {
        console.error('❌ Intento de crear plantilla por usuario no autorizado:', {
          email: req.user.email,
          rol: req.user.rol,
          empresaId: req.user.empresaId
        });
        return res.status(403).json({
          error: "Solo los administradores pueden crear plantillas",
          code: "ACCESO_DENEGADO_PLANTILLA"
        });
      }

      // Las plantillas requieren categoría obligatoria
      if (!categoria) {
        return res.status(400).json({
          error: "Las plantillas requieren una categoría obligatoria",
          code: "CATEGORIA_REQUERIDA_PLANTILLA",
          categoriasValidas: ['Seguridad', 'Operaciones', 'Calidad', 'Recursos Humanos', 'Ventas', 'Otro']
        });
      }

      // Validar que la categoría sea válida
      const categoriasValidas = ['Seguridad', 'Operaciones', 'Calidad', 'Recursos Humanos', 'Ventas', 'Otro'];
      if (!categoriasValidas.includes(categoria)) {
        return res.status(400).json({
          error: "Categoría inválida",
          code: "CATEGORIA_INVALIDA",
          categoriasValidas
        });
      }

      console.log('🔐 Creando plantilla por SuperAdmin:', {
        email: req.user.email,
        titulo,
        categoria
      });
    }

    // Validar cada campo según tipo
    const camposValidados = campos.map(campo => {
      // Generar ID si no tiene
      if (!campo.id && !campo._id) {
        const generatedId = `campo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        campo.id = generatedId;
        campo._id = generatedId;
      } else if (campo.id && !campo._id) {
        campo._id = campo.id;
      } else if (!campo.id && campo._id) {
        campo.id = campo._id;
      }

      // Validaciones específicas por tipo
      switch (campo.tipo) {
        case 'cuadricula_unica':
        case 'cuadricula_multiple':
          if (!campo.filas || campo.filas.length === 0) campo.filas = ["Fila 1"];
          if (!campo.columnas || campo.columnas.length === 0) campo.columnas = ["Columna 1"];
          break;
        case 'radio':
        case 'multiple':
        case 'dropdown':
          if (!campo.opciones || campo.opciones.length === 0) {
            campo.opciones = ["Opción 1"];
          }
          break;
        case 'escala':
          if (!campo.escalaConfig) {
            campo.escalaConfig = { min: 1, max: 5, etiquetaMin: '', etiquetaMax: '' };
          }
          break;
      }
      return campo;
    });

    let nuevoForm;
    
    if (isPostgres) {
      // Crear formulario en PostgreSQL
      nuevoForm = await Formulario.create({
        titulo: titulo.trim(),
        descripcion: descripcion || '',
        campos: camposValidados,
        empresaId: esPlantilla ? 'sistema' : (req.user.empresaId || 'sistema'),
        creadoPor: req.user._id || req.user.id,
        esPlantilla: esPlantilla || false,
        categoria: esPlantilla ? categoria : null,
        asignacion: asignacionFinal
      });
    } else {
      // Crear formulario en MongoDB (código original)
      nuevoForm = new Formulario({
        titulo: titulo.trim(),
        descripcion: descripcion || '',
        campos: camposValidados,
        empresaId: req.user.empresaId,
        creadoPor: req.user._id,
        esPlantilla: esPlantilla || false,
        categoria: esPlantilla ? categoria : null
      });
      await nuevoForm.save();
    }

    // Log de creación
    const formId = isPostgres ? nuevoForm.id : nuevoForm._id;
    console.log('📝 Formulario creado:', {
      id: formId,
      titulo: nuevoForm.titulo,
      esPlantilla: isPostgres ? nuevoForm.es_plantilla : nuevoForm.esPlantilla,
      categoria: nuevoForm.categoria,
      creadoPor: req.user.email,
      rol: req.user.rol,
      empresaId: req.user.empresaId
    });

    // Incrementar contador de formularios de la empresa
    const EmpresaModel = require('../models-pg/Empresa');
    const empresa = req.empresa;
    // Solo incrementar si existe empresa (caso no superadmin)
    if (empresa) {
      if (isPostgres) {
        await EmpresaModel.incrementarUsado(req.user.empresaId, 'formularios');
      } else {
        await empresa.incrementarContador('formularios');
      }
    }

    res.status(201).json({
      exito: true,
      mensaje: "Formulario creado exitosamente",
      data: nuevoForm
    });
  } catch (error) {
    console.error("❌ Error en crearFormulario:", error);
    res.status(500).json({
      error: "Error al crear el formulario",
      code: "SERVER_ERROR",
      detalle: error.message
    });
  }
};


// GET /api/formularios - Listar formularios
exports.obtenerFormularios = async (req, res) => {
  try {
    const { activo, esPlantilla } = req.query;
    const { Formulario, isPostgres } = getModels();
    const empresaId = req.user.empresaId;
    const db = require('../db/knex');

    let formularios;
    
    if (isPostgres) {
      if (esPlantilla === 'true') {
        // Plantillas del sistema (superadmin)
        formularios = await Formulario.findByFilters({ es_plantilla: true, empresa_id: 'sistema', activo: activo !== undefined ? activo === 'true' : undefined });
      } else if (req.user.rol === 'superadmin' && req.query.todos === 'true') {
        // SuperAdmin viendo todo
        const filters = { es_plantilla: false };
        if (activo !== undefined) filters.activo = activo === 'true';
        formularios = await Formulario.findByFilters(filters);
      } else if (req.user.rol === 'gerente' || req.user.rol === 'superadmin') {
        // Gerente ve todos los formularios de su empresa
        const filters = { empresa_id: empresaId, es_plantilla: false };
        if (activo !== undefined) filters.activo = activo === 'true';
        formularios = await Formulario.findByFilters(filters);
      } else {
        // Empleado: solo ve formularios de su empresa donde tiene acceso
        const userId = req.user._id || req.user.id;
        let query = db('formularios')
          .where('empresa_id', empresaId)
          .where('es_plantilla', false)
          .where('activo', true);
        if (activo !== undefined) query = query.where('activo', activo === 'true');

        const todos = await query.select('*').orderBy('created_at', 'desc');

        // Filtrar por asignacion
        formularios = todos.filter(f => {
          let asig = f.asignacion;
          if (typeof asig === 'string') {
            try {
              asig = JSON.parse(asig);
            } catch (e) {
              asig = null;
            }
          }
          
          asig = asig || { tipo: 'empresa', usuariosIds: [] };
          
          if (asig.tipo === 'empresa') return true;
          if (asig.tipo === 'usuarios') {
            return Array.isArray(asig.usuariosIds) && asig.usuariosIds.includes(Number(userId));
          }
          return false; // Seguro por defecto: ocultar si no coincide explícitamente
        });
      }
    } else {
      // MongoDB query (código original)
      const filtro = { empresaId };
      if (activo !== undefined) filtro.activo = activo === 'true';
      if (esPlantilla !== undefined) filtro.esPlantilla = esPlantilla === 'true';
      
      // SuperAdmin puede ver todos los formularios
      if (req.user.rol === 'superadmin' && req.query.todos === 'true') {
        delete filtro.empresaId;
      }
      
      formularios = await Formulario.find(filtro)
        .populate('creadoPor', 'nombre email')
        .sort({ createdAt: -1 });
    }

    res.json({
      exito: true,
      count: formularios.length,
      data: formularios
    });
  } catch (error) {
    console.error("Error en obtenerFormularios:", error);
    res.status(500).json({
      error: "Error al obtener formularios",
      code: "SERVER_ERROR"
    });
  }
};

// GET /api/formularios/:id - Obtener formulario por ID
exports.obtenerFormularioPorId = async (req, res) => {
  try {
    const { id } = req.params;
    const { Formulario, isPostgres } = getModels();
    const empresaId = req.user.empresaId;

    let formulario;
    
    if (isPostgres) {
      // PostgreSQL query
      formulario = await Formulario.findById(id);
      
      // Verificar permisos si no es superadmin
      if (req.user.rol !== 'superadmin' && formulario.empresa_id !== empresaId && formulario.empresa_id !== 'sistema') {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }

      // 🔒 Control de visibilidad para empleados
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
          const userId = req.user._id || req.user.id;
          if (!Array.isArray(asig.usuariosIds) || !asig.usuariosIds.includes(Number(userId))) {
            return res.status(403).json({
              error: "No tienes permisos para acceder a este formulario",
              code: "ACCESO_DENEGADO"
            });
          }
        } else if (asig.tipo !== 'empresa') {
          return res.status(403).json({
            error: "No tienes permisos para acceder a este formulario",
            code: "ACCESO_DENEGADO"
          });
        }
      }
    } else {
      // MongoDB query (código original)
      const filtro = { _id: id };
      // Si no es superadmin, filtrar por empresa
      if (req.user.rol !== 'superadmin') {
        filtro.empresaId = empresaId;
      }
      
      formulario = await Formulario.findOne(filtro)
        .populate('creadoPor', 'nombre email');
    }

    if (!formulario) {
      return res.status(404).json({
        error: "Formulario no encontrado",
        code: "FORMULARIO_NOT_FOUND"
      });
    }

    res.json({
      exito: true,
      data: formulario
    });
  } catch (error) {
    console.error("Error en obtenerFormularioPorId:", error);
    res.status(500).json({
      error: "Error al obtener formulario",
      code: "SERVER_ERROR"
    });
  }
};

// PUT /api/formularios/:id - Actualizar formulario
exports.actualizarFormulario = async (req, res) => {
  try {
    const { id } = req.params;
    const { titulo, descripcion, campos, activo, esPlantilla, categoria, asignacion } = req.body;
    const { Formulario, isPostgres } = getModels();
    const empresaId = req.user.empresaId;

    let formulario;
    
    let camposValidados;
    if (campos) {
      if (!Array.isArray(campos)) {
        return res.status(400).json({
          error: "Los campos del formulario deben ser un array",
          code: "CAMPOS_INVALIDOS"
        });
      }
      camposValidados = campos.map(campo => {
        // Generar/sincronizar ID
        if (!campo.id && !campo._id) {
          const generatedId = `campo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          campo.id = generatedId;
          campo._id = generatedId;
        } else if (campo.id && !campo._id) {
          campo._id = campo.id;
        } else if (!campo.id && campo._id) {
          campo.id = campo._id;
        }

        // Validaciones específicas por tipo
        switch (campo.tipo) {
          case 'cuadricula_unica':
          case 'cuadricula_multiple':
            if (!campo.filas || campo.filas.length === 0) campo.filas = ["Fila 1"];
            if (!campo.columnas || campo.columnas.length === 0) campo.columnas = ["Columna 1"];
            break;
          case 'radio':
          case 'multiple':
          case 'dropdown':
            if (!campo.opciones || campo.opciones.length === 0) {
              campo.opciones = ["Opción 1"];
            }
            break;
          case 'escala':
            if (!campo.escalaConfig) {
              campo.escalaConfig = { min: 1, max: 5, etiquetaMin: '', etiquetaMax: '' };
            }
            break;
        }
        return campo;
      });
    }

    if (isPostgres) {
      // PostgreSQL update
      formulario = await Formulario.findById(id);
      if (!formulario || (req.user.rol !== 'superadmin' && formulario.empresa_id !== empresaId)) {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }
      
      const updateData = {};
      if (titulo) updateData.titulo = titulo.trim();
      if (descripcion !== undefined) updateData.descripcion = descripcion;
      if (campos) updateData.campos = camposValidados;
      if (activo !== undefined) updateData.activo = activo;
      if (esPlantilla !== undefined) updateData.es_plantilla = esPlantilla;
      if (categoria !== undefined) updateData.categoria = categoria;
      if (asignacion !== undefined) {
        updateData.asignacion = {
          tipo: asignacion.tipo === 'usuarios' ? 'usuarios' : 'empresa',
          usuariosIds: asignacion.tipo === 'usuarios'
            ? (Array.isArray(asignacion.usuariosIds) ? asignacion.usuariosIds.map(Number) : [])
            : []
        };
      }
      
      await Formulario.update(id, updateData);
      formulario = await Formulario.findById(id); // Refresh
    } else {
      // MongoDB update (código original)
      formulario = await Formulario.findOne({ _id: id, empresaId });
      if (!formulario) {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }
      
      // Actualizar campos
      if (titulo) formulario.titulo = titulo.trim();
      if (descripcion !== undefined) formulario.descripcion = descripcion;
      if (campos) {
        formulario.campos = camposValidados;
        formulario.markModified('campos');
      }
      if (activo !== undefined) formulario.activo = activo;
      if (esPlantilla !== undefined) formulario.esPlantilla = esPlantilla;
      if (categoria !== undefined) formulario.categoria = categoria;
      
      await formulario.save();
    }

    res.json({
      exito: true,
      mensaje: "Formulario actualizado exitosamente",
      data: formulario
    });
  } catch (error) {
    console.error("Error en actualizarFormulario:", error);
    res.status(500).json({
      error: "Error al actualizar formulario",
      code: "SERVER_ERROR",
      detalle: error.message
    });
  }
};

// DELETE /api/formularios/:id - Eliminar formulario
exports.eliminarFormulario = async (req, res) => {
  try {
    const { id } = req.params;
    const { Formulario, isPostgres } = getModels();
    const empresaId = req.user.empresaId;

    if (isPostgres) {
      // PostgreSQL soft delete
      const formulario = await Formulario.findById(id);
      if (!formulario || (req.user.rol !== 'superadmin' && formulario.empresa_id !== empresaId)) {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }
      
      await Formulario.update(id, { activo: false });
    } else {
      // MongoDB soft delete (código original)
      const formulario = await Formulario.findOne({ _id: id, empresaId });
      if (!formulario) {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }
      
      // Soft delete: marcar como inactivo en lugar de eliminar
      formulario.activo = false;
      await formulario.save();
      // await formulario.deleteOne(); // Para eliminación permanente
    }

    res.json({
      exito: true,
      mensaje: "Formulario eliminado exitosamente"
    });
  } catch (error) {
    console.error("Error en eliminarFormulario:", error);
    res.status(500).json({
      error: "Error al eliminar formulario",
      code: "SERVER_ERROR"
    });
  }
};

// PATCH /api/formularios/:id/activar - Toggle estado activo
exports.toggleActivo = async (req, res) => {
  try {
    const { id } = req.params;
    const { Formulario, isPostgres } = getModels();
    const empresaId = req.user.empresaId;

    let formulario;
    
    if (isPostgres) {
      // PostgreSQL toggle
      formulario = await Formulario.findById(id);
      if (!formulario || (req.user.rol !== 'superadmin' && formulario.empresa_id !== empresaId)) {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }
      
      const nuevoEstado = !formulario.activo;
      await Formulario.update(id, { activo: nuevoEstado });
      formulario.activo = nuevoEstado;
    } else {
      // MongoDB toggle (código original)
      formulario = await Formulario.findOne({ _id: id, empresaId });
      if (!formulario) {
        return res.status(404).json({
          error: "Formulario no encontrado",
          code: "FORMULARIO_NOT_FOUND"
        });
      }
      
      formulario.activo = !formulario.activo;
      await formulario.save();
    }

    res.json({
      exito: true,
      mensaje: `Formulario ${formulario.activo ? 'activado' : 'desactivado'}`,
      data: { activo: formulario.activo }
    });
  } catch (error) {
    console.error("Error en toggleActivo:", error);
    res.status(500).json({
      error: "Error cambiando estado del formulario",
      code: "SERVER_ERROR"
    });
  }
};

// Métodos de respuestas movidos a respuestaController.js

// Métodos de listar respuestas movidos a respuestaController.js
