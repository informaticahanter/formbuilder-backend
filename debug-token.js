/**
 * Debug del token JWT
 */

require('dotenv').config();
const jwt = require('jsonwebtoken');
const User = require('./models-pg/User');

async function debugToken() {
  try {
    console.log('🔍 Debug del token JWT...\n');

    const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MjgsInJvbCI6InN1cGVyYWRtaW4iLCJlbXByZXNhSWQiOiJTSVNURU1BX0dMT0JBTCIsImlhdCI6MTc3ODUzODk1MiwiZXhwIjoxNzc4NjI1MzUyfQ.hpKgD6ZK7cL0xmdpKstB1RyuQVv28BzeWAWJ6UUGnS4';

    console.log('1. Token a verificar:', token.substring(0, 50) + '...');

    // 2. Verificar token sin buscar usuario
    console.log('\n2. Verificando token...');
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secreta');
      console.log('✅ Token válido');
      console.log('   Decoded:', JSON.stringify(decoded, null, 2));
      
      const userId = decoded.user?.id || decoded.id;
      console.log('   User ID:', userId);
      
      // 3. Buscar usuario
      console.log('\n3. Buscando usuario...');
      const user = await User.findById(userId);
      
      if (user) {
        console.log('✅ Usuario encontrado:');
        console.log('   ID:', user.id);
        console.log('   Email:', user.email);
        console.log('   Rol:', user.rol);
        console.log('   Activo:', user.is_active);
        console.log('   Empresa ID:', user.empresa_id);
        
        // 4. Verificar middleware
        console.log('\n4. Simulando middleware...');
        
        // Simular req.user
        const mockReq = {
          user: {
            id: user.id,
            email: user.email,
            rol: user.rol,
            is_active: user.is_active,
            empresa_id: user.empresa_id
          }
        };
        
        console.log('   req.user.rol:', mockReq.user.rol);
        console.log('   requireSuperAdmin check:', mockReq.user.rol !== 'superadmin' ? '❌ Fallido' : '✅ Exitoso');
        
      } else {
        console.log('❌ Usuario no encontrado');
      }
      
    } catch (error) {
      console.log('❌ Error verificando token:', error.message);
      console.log('   Error name:', error.name);
      console.log('   Error message:', error.message);
      
      if (error.name === 'TokenExpiredError') {
        console.log('   Token expirado');
      } else if (error.name === 'JsonWebTokenError') {
        console.log('   Token inválido');
      }
    }

  } catch (error) {
    console.error('\n❌ Error general:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugToken();
