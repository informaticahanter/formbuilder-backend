require('dotenv').config();
const isPostgres = process.env.USE_POSTGRES === 'postgres';

// controllers/usuarioController.js - Controlador de Usuarios/Gestión de Equipo (Contrato v1.0)
// VERSIÓN POSTGRES PURA - Migración Completa
const User = require('../models-pg/User');
const Empresa = require('../models-pg/Empresa');
const bcrypt = require('bcryptjs');

function getModels() {
  return {
    User,
    Empresa,
    isPostgres: true
  };
}

// GET /api/usuarios/equipo - Listar equipo de la empresa
exports.getEquipo = async (req, res) => {
  try {
    const empresaId = req.user.empresaId;

    // Si es superadmin, puede ver todos los usuarios de cualquier empresa (si se pasa empresaId)
    const filtroEmpresa = req.user.rol === 'superadmin' && req.query.empresaId
      ? req.query.empresaId
      : empresaId;

    // Corrección: Usar findByEmpresaId en lugar de findByEmpresa (no existe en PG model)
    const equipo = await User.findByEmpresaId(filtroEmpresa);

    res.json({
      exito: true,
      count: equipo.length,
      data: equipo
    });
  } catch (error) {
    console.error('Error en getEquipo:', error);
    res.status(500).json({
      error: 'Error al obtener el equipo',
      code: 'SERVER_ERROR'
    });
  }
};

// POST /api/usuarios/registro-equipo - Crear usuario en la empresa
exports.registrarEquipo = async (req, res) => {
  try {
    const { nombre, email, password, rol = 'empleado' } = req.body;
    const empresaId = req.user.empresaId;

    // Validaciones
    if (!nombre || !email || !password) {
      return res.status(400).json({
        error: 'Faltan campos requeridos: nombre, email, password',
        code: 'MISSING_FIELDS'
      });
    }

    // Validar rol permitido
    const rolesPermitidos = ['empleado', 'gerente'];
    if (!rolesPermitidos.includes(rol)) {
      return res.status(400).json({
        error: `Rol no válido. Permitidos: ${rolesPermitidos.join(', ')}`,
        code: 'INVALID_ROLE'
      });
    }

    // Verificar si el email ya existe
    const usuarioExistente = await User.findByEmail(email.toLowerCase());
    if (usuarioExistente) {
      return res.status(409).json({
        error: 'El email ya está registrado',
        code: 'EMAIL_EXISTS'
      });
    }

    // Crear usuario en PostgreSQL — hashear contraseña antes de guardar
    const passwordHash = bcrypt.hashSync(password, 10);
    const nuevoUsuario = await User.create({
      nombre,
      email: email.toLowerCase(),
      password: passwordHash,
      rol,
      empresaId: empresaId,
      isActive: true
    });

    // Incrementar contador de usuarios de la empresa
    const empresa = await Empresa.findByEmpresaId(empresaId);
    if (empresa) {
      await Empresa.incrementarUsado(empresaId, 'usuarios');
    }

    res.status(201).json({
      exito: true,
      mensaje: 'Usuario creado exitosamente',
      data: {
        _id: nuevoUsuario.id || nuevoUsuario._id,
        nombre: nuevoUsuario.nombre,
        email: nuevoUsuario.email,
        rol: nuevoUsuario.rol,
        empresaId: nuevoUsuario.empresa_id || nuevoUsuario.empresaId,
        activo: nuevoUsuario.is_active
      }
    });
  } catch (error) {
    console.error('Error en registrarEquipo:', error);
    res.status(500).json({
      error: 'Error al registrar usuario',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};

// DELETE /api/usuarios/:id - Eliminar usuario del equipo
exports.eliminarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const empresaId = req.user.empresaId;

    const usuario = await User.findById(id);
    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND'
      });
    }

    // No permitir eliminar al último gerente (Corrección: Usar findByEmpresaAndRol en lugar de countByRoleAndEmpresa)
    if (usuario.rol === 'gerente') {
      const gerentes = await User.findByEmpresaAndRol(empresaId, 'gerente');
      const gerentesActivos = gerentes.filter(g => g.is_active);
      if (gerentesActivos.length <= 1) {
        return res.status(400).json({
          error: 'No se puede eliminar al único gerente de la empresa',
          code: 'LAST_GERENTE'
        });
      }
    }

    // Soft delete: marcar como inactivo
    await User.update(id, { isActive: false });

    res.json({
      exito: true,
      mensaje: 'Usuario eliminado exitosamente'
    });
  } catch (error) {
    console.error('Error en eliminarUsuario:', error);
    res.status(500).json({
      error: 'Error al eliminar usuario',
      code: 'SERVER_ERROR'
    });
  }
};

// PATCH /api/usuarios/:id/activar - Activar/desactivar usuario
exports.toggleActivo = async (req, res) => {
  try {
    const { id } = req.params;
    const empresaId = req.user.empresaId;

    const db = require('../db/knex');
    const usuario = await User.findById(id);
    if (!usuario || (usuario.empresa_id !== empresaId && usuario.empresaId !== empresaId)) {
      return res.status(404).json({
        error: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND'
      });
    }

    // No permitir desactivar al último gerente
    if (usuario.rol === 'gerente' && usuario.is_active) {
      const result = await db('users')
        .where({ empresa_id: empresaId, rol: 'gerente', is_active: true })
        .count('id as count')
        .first();
      const gerentesCount = parseInt(result.count);
      if (gerentesCount <= 1) {
        return res.status(400).json({
          error: 'No se puede desactivar al único gerente de la empresa',
          code: 'LAST_GERENTE'
        });
      }
    }

    const nuevoEstado = !usuario.is_active;
    await User.update(id, { isActive: nuevoEstado });

    res.json({
      exito: true,
      mensaje: `Usuario ${nuevoEstado ? 'activado' : 'desactivado'}`,
      data: { activo: nuevoEstado }
    });
  } catch (error) {
    console.error('Error en toggleActivo:', error);
    res.status(500).json({
      error: 'Error cambiando estado del usuario',
      code: 'SERVER_ERROR'
    });
  }
};

// PUT /api/usuarios/:id - Actualizar usuario
exports.actualizarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, email, password, rol } = req.body;
    const empresaId = req.user.empresaId;
    const bcrypt = require('bcryptjs');

    const usuario = await User.findById(id);
    if (!usuario || (req.user.rol !== 'superadmin' && usuario.empresa_id !== empresaId)) {
      return res.status(404).json({
        error: 'Usuario no encontrado',
        code: 'USER_NOT_FOUND'
      });
    }

    const updateData = {};
    if (nombre) updateData.nombre = nombre;
    if (email) {
      const emailLower = email.toLowerCase();
      if (emailLower !== usuario.email.toLowerCase()) {
        const usuarioExistente = await User.findByEmail(emailLower);
        if (usuarioExistente) {
          return res.status(409).json({
            error: 'El email ya está registrado',
            code: 'EMAIL_EXISTS'
          });
        }
        updateData.email = emailLower;
      }
    }
    
    if (rol) {
      const rolesPermitidos = ['empleado', 'gerente'];
      if (!rolesPermitidos.includes(rol)) {
        return res.status(400).json({
          error: `Rol no válido. Permitidos: ${rolesPermitidos.join(', ')}`,
          code: 'INVALID_ROLE'
        });
      }
      
      if (usuario.rol === 'gerente' && rol === 'empleado') {
        const db = require('../db/knex');
        const result = await db('users')
          .where({ empresa_id: usuario.empresa_id, rol: 'gerente', is_active: true })
          .count('id as count')
          .first();
        const gerentesCount = parseInt(result.count);
        if (gerentesCount <= 1) {
          return res.status(400).json({
            error: 'No se puede cambiar el rol al único gerente de la empresa',
            code: 'LAST_GERENTE'
          });
        }
      }
      updateData.rol = rol;
    }

    if (password && password.trim().length >= 6) {
      updateData.password = bcrypt.hashSync(password.trim(), 10);
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        error: 'No se enviaron datos para actualizar',
        code: 'NO_DATA'
      });
    }

    await User.update(id, updateData);
    const usuarioActualizado = await User.findById(id);

    res.json({
      exito: true,
      mensaje: 'Usuario actualizado exitosamente',
      data: {
        _id: usuarioActualizado.id || usuarioActualizado._id,
        nombre: usuarioActualizado.nombre,
        email: usuarioActualizado.email,
        rol: usuarioActualizado.rol,
        empresaId: usuarioActualizado.empresa_id || usuarioActualizado.empresaId,
        activo: usuarioActualizado.is_active
      }
    });
  } catch (error) {
    console.error('Error en actualizarUsuario:', error);
    res.status(500).json({
      error: 'Error al actualizar usuario',
      code: 'SERVER_ERROR',
      detalle: error.message
    });
  }
};
