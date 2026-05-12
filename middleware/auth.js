const jwt = require('jsonwebtoken');
const User = require('../models-pg/User');

module.exports = async function(req, res, next) {
    // 1. Intentar leer el token
    const token = req.header('x-auth-token');

    console.log("--- Verificando Token (middleware/auth.js) ---");

    if (!token) {
        return res.status(401).json({ msg: 'No hay token, permiso denegado' });
    }

    try {
        const cifrado = jwt.verify(token, process.env.JWT_SECRET);
        
        // Cargar usuario completo de la BD para asegurar tener empresaId y estado actualizado
        // El payload del token debería contener 'id' o 'user.id'
        const userId = cifrado.id || (cifrado.user ? cifrado.user.id : null);
        
        const user = await User.findById(userId).select('-password');
        
        if (!user) {
            return res.status(401).json({ msg: 'Usuario no encontrado' });
        }

        // Asignar el objeto completo del usuario (incluyendo empresaId)
        req.user = user;
        
        console.log("Token válido para usuario ID:", user._id, "Empresa ID:", user.empresaId);
        next();
    } catch (error) {
        console.log("Error al verificar token:", error.message);
        res.status(401).json({ msg: 'Token no válido o expirado' });
    }
};
