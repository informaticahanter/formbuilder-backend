// middleware/authMiddleware.js - Versión con debug extendido
const jwt = require('jsonwebtoken');
const User = require('../models-pg/User');

// 1. verifyToken - Verifica token JWT válido
exports.verifyToken = async (req, res, next) => {
  try {
    console.log('🔍 DEBUG verifyToken - Iniciando');
    console.log('🔍 Headers recibidos:', JSON.stringify(req.headers, null, 2));
    
    const token = req.header('x-auth-token');
    console.log('🔍 Token extraído:', token ? `${token.substring(0, 20)}...` : 'NULL');

    if (!token) {
      console.log('❌ ERROR: No hay token en headers');
      return res.status(401).json({ 
        error: 'No hay token, autorización denegada',
        code: 'TOKEN_MISSING'
      });
    }

    console.log('🔍 Verificando token con JWT_SECRET...');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secreta');
    console.log('🔍 Token decodificado:', JSON.stringify(decoded, null, 2));
    
    // Buscar usuario en base de datos
    const userId = decoded.user?.id || decoded.id;
    console.log('🔍 UserID a buscar:', userId);
    
    console.log('🔍 Buscando usuario en PostgreSQL...');
    const user = await User.findById(userId);
    
    if (user) {
      console.log('✅ Usuario encontrado:', user.email);
      console.log('✅ Usuario rol:', user.rol);
      console.log('✅ Usuario activo:', user.is_active);
      
      // No enviar contraseña en el response
      delete user.password;
    } else {
      console.log('❌ ERROR: Usuario no encontrado en BD');
      console.log('❌ UserID buscado:', userId);
      console.log('❌ Posibles causas:');
      console.log('   • Usuario eliminado de la BD');
      console.log('   • Error en conexión a PostgreSQL');
      console.log('   • Modelo User.findById fallando');
      
      return res.status(401).json({ 
        error: 'Token válido pero usuario no existe',
        code: 'USER_NOT_FOUND'
      });
    }

    if (!user.is_active) {
      console.log('❌ ERROR: Usuario desactivado');
      return res.status(401).json({ 
        error: 'Usuario desactivado',
        code: 'USER_INACTIVE'
      });
    }

    console.log('✅ Token válido, usuario activo - Adjuntando al request');
    req.user = user;
    next();
  } catch (error) {
    console.error('❌ ERROR verifyToken:', error.message);
    console.error('❌ Stack:', error.stack);
    return res.status(401).json({ 
      error: 'Token no válido',
      code: 'TOKEN_INVALID'
    });
  }
};
