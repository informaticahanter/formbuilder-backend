// controllers/authController.js - Controlador de Autenticación (Contrato v1.0)
// VERSIÓN POSTGRES PURA - Migración Completa
const User = require('../models-pg/User');
const Empresa = require('../models-pg/Empresa');

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Helper para generar token JWT
const generarToken = (user) => {
  return jwt.sign(
    { 
      id: user.id || user._id, 
      rol: user.rol, 
      empresaId: user.empresaId || user.empresa_id 
    },
    process.env.JWT_SECRET || 'secreta',
    { expiresIn: '24h' }
  );
};

// Helper para formatear respuesta de usuario según contrato
// Normaliza la respuesta tanto si viene de MongoDB como de PostgreSQL
const formatUserResponse = (user, empresa = null) => {
  // Normalizar IDs (PostgreSQL usa 'id', MongoDB usa '_id')
  const userId = user._id || user.id;
  
  const userData = {
    _id: userId,
    nombre: user.nombre,
    email: user.email,
    rol: user.rol,
    empresaId: user.empresaId || user.empresa_id,
    fotoUrl: user.fotoUrl || user.foto_url,
    perfil: user.perfil,
    configuracion: user.configuracion || user.configuracion_notificaciones
  };

  // Si hay empresa, incluirla en la respuesta (para login)
  if (empresa) {
    userData.empresa = {
      nombre: empresa.nombre,
      status: empresa.status,
      branding: empresa.branding,
      plan: empresa.plan
    };
  }

  return userData;
};

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { nombre, email, password, rol, empresaId } = req.body;

    // Validaciones
    if (!nombre || !email || !password || !empresaId) {
      return res.status(400).json({ 
        error: "Faltan campos requeridos",
        code: "MISSING_FIELDS"
      });
    }

    // Verificar si empresa existe
    const empresa = await Empresa.findByEmpresaId(empresaId);
    if (!empresa) {
      return res.status(404).json({ 
        error: "Empresa no encontrada",
        code: "EMPRESA_NOT_FOUND"
      });
    }
    
    // Verificar si usuario existe
    const usuarioExistente = await User.findByEmail(email);
    
    if (usuarioExistente) {
      return res.status(409).json({ 
        error: "El email ya está registrado",
        code: "EMAIL_EXISTS"
      });
    }
    
    // Crear usuario en PostgreSQL
    const nuevoUsuario = await User.create({
      nombre,
      email,
      password: bcrypt.hashSync(password, 10), // Hashear contraseña aquí
      rol: rol || 'empleado',
      empresaId: empresaId,
      isActive: true
    });
    
    // Incrementar contador en PostgreSQL
    await Empresa.incrementarUsado(empresaId, 'usuarios');

    // Generar token
    const token = generarToken(nuevoUsuario);

    res.status(201).json({
      exito: true,
      mensaje: "Usuario registrado exitosamente",
      token,
      user: formatUserResponse(nuevoUsuario, empresa)
    });
  } catch (err) {
    console.error("Error en registro:", err);
    res.status(500).json({ 
      error: "Error interno del servidor", 
      code: "SERVER_ERROR",
      detalle: err.message 
    });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log("🔐 Intento de login para:", email);

    // Buscar usuario
    const usuario = await User.findByEmail(email);
    if (!usuario) {
      return res.status(401).json({ 
        error: "Credenciales inválidas",
        code: "INVALID_CREDENTIALS"
      });
    }

    // Verificar si usuario está activo
    if (!usuario.is_active) {
      return res.status(401).json({ 
        error: "Usuario desactivado. Contacte al administrador.",
        code: "USER_INACTIVE"
      });
    }

    // Verificar contraseña
    const passwordHash = usuario.password;
    if (!passwordHash) {
      return res.status(500).json({ 
        error: "Error interno del servidor",
        code: "SERVER_ERROR",
        detalle: "Usuario sin contraseña"
      });
    }
    const esValida = await bcrypt.compare(password, passwordHash);
    if (!esValida) {
      return res.status(401).json({ 
        error: "Credenciales inválidas",
        code: "INVALID_CREDENTIALS"
      });
    }

    // Buscar información de la empresa (excepto para SuperAdmin)
    let empresa = null;
    
    if (usuario.rol === 'superadmin' && usuario.empresa_id === 'SISTEMA_GLOBAL') {
      console.log("   🏢 SuperAdmin detectado - sin empresa requerida");
    } else {
      console.log("🔍 Buscando empresa para usuario:", usuario.email);
      console.log("   empresaId del usuario:", usuario.empresa_id);
      
      // Buscar empresa - el usuario tiene empresa_id numérico (14) pero empresa usa empresa_id string ("demo-empresa")
      // Primero buscar por ID para obtener el registro completo (solo si es numérico)
      const isNumeric = !isNaN(usuario.empresa_id) && !isNaN(parseInt(usuario.empresa_id));
      if (isNumeric) {
        try {
          const empresaPorId = await Empresa.findById(usuario.empresa_id);
          if (empresaPorId) empresa = empresaPorId;
        } catch (e) {
          console.warn('Advertencia al buscar empresa por ID numérico en login:', e.message);
        }
      }
      
      if (!empresa) {
        // Si no es numérico o no la encontró, buscar por empresa_id string
        empresa = await Empresa.findByEmpresaId(usuario.empresa_id);
      }
      console.log("   Resultado búsqueda:", empresa ? `✅ ${empresa.nombre}` : "❌ No encontrada");
      
      if (!empresa) {
        // Verificar todas las empresas disponibles
        const todasEmpresas = await Empresa.findAll();
        console.log("   Empresas disponibles:", todasEmpresas.map(e => e.empresa_id));
        
        return res.status(404).json({ 
          error: "Empresa asociada no encontrada",
          code: "EMPRESA_NOT_FOUND",
          debug: {
            usuarioEmpresaId: usuario.empresa_id,
            empresasDisponibles: todasEmpresas.map(e => e.empresa_id)
          }
        });
      }

      // Verificar si empresa está activa
      if (empresa.status !== 'activa') {
        return res.status(403).json({ 
          error: `Empresa ${empresa.status}. Contacte al administrador.`,
          code: "EMPRESA_NOT_ACTIVE",
          status: empresa.status
        });
      }
    }

    // Actualizar último acceso
    await User.update(usuario.id, { ultimo_acceso: new Date() });

    // Generar token
    const token = generarToken(usuario);

    console.log("✅ Login exitoso:", usuario.email, "| Rol:", usuario.rol);

    // Respuesta según contrato v1.0
    res.json({
      exito: true,
      token,
      user: formatUserResponse(usuario, empresa)
    });
  } catch (err) {
    console.error("❌ Error en login:", err);
    res.status(500).json({ 
      error: "Error interno del servidor",
      code: "SERVER_ERROR",
      detalle: err.message 
    });
  }
};

// GET /api/auth/verify - Verificar token
exports.verify = async (req, res) => {
  try {
    // El middleware verifyToken ya adjuntó el usuario
    const userId = req.user._id || req.user.id;
    const usuario = await User.findById(userId);
    
    if (!usuario) {
      return res.status(404).json({ 
        error: "Usuario no encontrado",
        code: "USER_NOT_FOUND"
      });
    }

    // Buscar empresa
    const empresa = await Empresa.findByEmpresaId(usuario.empresa_id);

    res.json({
      exito: true,
      valido: true,
      user: formatUserResponse(usuario, empresa)
    });
  } catch (err) {
    console.error("Error en verify:", err);
    res.status(500).json({ 
      error: "Error verificando token",
      code: "VERIFY_ERROR"
    });
  }
};

// POST /api/auth/logout - Cerrar sesión
exports.logout = async (req, res) => {
  // En JWT no hay "logout" server-side real, pero podemos:
  // 1. Registrar el logout en logs
  // 2. Implementar blacklist de tokens (opcional)
  
  console.log("👋 Logout:", req.user.email);
  
  res.json({
    exito: true,
    mensaje: "Sesión cerrada exitosamente"
  });
};