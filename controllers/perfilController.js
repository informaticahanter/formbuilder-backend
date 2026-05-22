require('dotenv').config();

// controllers/perfilController.js - Controlador de Perfil (Contrato v1.0)
// VERSIÓN POSTGRES PURA
const User = require('../models-pg/User');
const bcrypt = require('bcryptjs');

// GET /api/usuarios/perfil
exports.getPerfil = async (req, res) => {
  try {
    const userId = req.user._id || req.user.id;
    const usuario = await User.findById(userId);

    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado', code: 'USER_NOT_FOUND' });
    }

    // Mapear columnas Postgres -> formato esperado por el frontend
    const userData = {
      _id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      empresaId: usuario.empresa_id,
      fotoUrl: usuario.foto_url || null,
      // 'perfil' es un objeto virtual: teléfono viene de columna propia, DNI del JSONB metadata
      perfil: {
        dni: usuario.metadata?.dni || '',
        telefono: usuario.telefono || ''
      },
      ultimoAcceso: usuario.ultimo_acceso,
      createdAt: usuario.created_at
    };

    res.json({ exito: true, data: userData });
  } catch (error) {
    console.error('Error en getPerfil:', error);
    res.status(500).json({ error: 'Error obteniendo perfil', code: 'SERVER_ERROR' });
  }
};

// PUT /api/usuarios/perfil
exports.updatePerfil = async (req, res) => {
  try {
    const { nombre, perfil } = req.body;
    const userId = req.user._id || req.user.id;

    const updateData = {};
    if (nombre) updateData.nombre = nombre;

    // 'perfil' no es columna propia - mapear sus campos a columnas reales de Postgres
    if (perfil) {
      if (perfil.telefono !== undefined) updateData.telefono = perfil.telefono;
      // DNI se guarda en el JSONB metadata
      if (perfil.dni !== undefined) {
        const usuarioActual = await User.findById(userId);
        const metaActual = usuarioActual?.metadata || {};
        updateData.metadata = { ...metaActual, dni: perfil.dni };
      }
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: 'No hay datos para actualizar', code: 'NO_DATA' });
    }

    await User.update(userId, updateData);
    const usuario = await User.findById(userId);

    if (!usuario) {
      return res.status(404).json({ error: 'Usuario no encontrado', code: 'USER_NOT_FOUND' });
    }

    res.json({
      exito: true,
      mensaje: 'Perfil actualizado exitosamente',
      data: {
        _id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        empresaId: usuario.empresa_id,
        fotoUrl: usuario.foto_url || null,
        perfil: {
          dni: usuario.metadata?.dni || '',
          telefono: usuario.telefono || ''
        }
      }
    });
  } catch (error) {
    console.error('Error en updatePerfil:', error);
    res.status(500).json({ error: 'Error actualizando perfil', code: 'SERVER_ERROR', detalle: error.message });
  }
};

// POST /api/usuarios/perfil/foto
exports.uploadFoto = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se proporcionó ninguna foto', code: 'NO_FILE' });
    }

    let fotoUrl = req.file.path.replace(/\\/g, '/');
    const idx = fotoUrl.toLowerCase().indexOf('uploads/');
    if (idx !== -1) {
      fotoUrl = fotoUrl.substring(idx);
    }
    const userId = req.user.id || req.user._id;

    await User.update(userId, { foto: fotoUrl });
    const usuario = await User.findById(userId);

    res.json({
      exito: true,
      mensaje: 'Foto de perfil actualizada',
      fotoUrl,
      data: {
        _id: usuario.id,
        nombre: usuario.nombre,
        fotoUrl: usuario.foto_url || null
      }
    });
  } catch (error) {
    console.error('Error en uploadFoto:', error);
    res.status(500).json({ error: 'Error subiendo foto', code: 'SERVER_ERROR', detalle: error.message });
  }
};

// PUT /api/usuarios/password
exports.changePassword = async (req, res) => {
  try {
    const { passwordActual, passwordNuevo } = req.body;

    if (!passwordActual || !passwordNuevo) {
      return res.status(400).json({ error: 'Se requiere contraseña actual y nueva', code: 'MISSING_PASSWORDS' });
    }

    const userId = req.user.id || req.user._id;
    const usuario = await User.findById(userId);

    const esValida = await bcrypt.compare(passwordActual, usuario.password);
    if (!esValida) {
      return res.status(401).json({ error: 'Contraseña actual incorrecta', code: 'INVALID_PASSWORD' });
    }

    if (passwordNuevo.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres', code: 'PASSWORD_TOO_SHORT' });
    }

    const hashed = bcrypt.hashSync(passwordNuevo, 10);
    await User.update(userId, { password: hashed });

    res.json({ exito: true, mensaje: 'Contraseña actualizada exitosamente' });
  } catch (error) {
    console.error('Error en changePassword:', error);
    res.status(500).json({ error: 'Error cambiando contraseña', code: 'SERVER_ERROR', detalle: error.message });
  }
};
