/**
 * Debug login completo
 */

require('dotenv').config();
const User = require('./models-pg/User');
const Empresa = require('./models-pg/Empresa');
const bcrypt = require('bcryptjs');

async function debugLogin() {
  try {
    console.log('🔍 Debug login completo...\n');

    const email = 'gerente@demo-empresa.com';
    const password = 'admin123';

    // 1. Buscar usuario con el modelo
    console.log('1. Buscando usuario con modelo...');
    const usuario = await User.findByEmail(email);
    
    if (!usuario) {
      console.log('❌ Usuario no encontrado');
      return;
    }

    console.log('✅ Usuario encontrado:');
    console.log('   ID:', usuario.id);
    console.log('   Email:', usuario.email);
    console.log('   Nombre:', usuario.nombre);
    console.log('   Rol:', usuario.rol);
    console.log('   Empresa ID:', usuario.empresa_id);
    console.log('   Activo:', usuario.is_active);

    // 2. Verificar contraseña
    console.log('\n2. Verificando contraseña...');
    if (!usuario.password) {
      console.log('❌ Usuario sin contraseña');
      return;
    }
    
    try {
      const esValida = await bcrypt.compare(password, usuario.password);
      console.log('   bcrypt.compare resultado:', esValida);
    } catch (error) {
      console.log('❌ bcrypt.compare error:', error.message);
      
      try {
        const esValidaSync = bcrypt.compareSync(password, usuario.password);
        console.log('   bcrypt.compareSync resultado:', esValidaSync);
      } catch (error2) {
        console.log('❌ bcrypt.compareSync error:', error2.message);
      }
    }

    // 3. Buscar empresa
    console.log('\n3. Buscando empresa...');
    
    if (usuario.rol === 'superadmin' && usuario.empresa_id === 'SISTEMA_GLOBAL') {
      console.log('🏢 SuperAdmin detectado');
    } else {
      console.log('   empresa_id del usuario:', usuario.empresa_id);
      
      try {
        let empresa = null;
        
        // Intentar por ID numérico
        if (typeof usuario.empresa_id === 'number') {
          empresa = await Empresa.findById(usuario.empresa_id);
          console.log('   Búsqueda por ID numérico:', empresa ? '✅ Encontrada' : '❌ No encontrada');
        }
        
        // Intentar por empresa_id string
        if (!empresa) {
          empresa = await Empresa.findByEmpresaId(usuario.empresa_id);
          console.log('   Búsqueda por empresa_id string:', empresa ? '✅ Encontrada' : '❌ No encontrada');
        }
        
        if (empresa) {
          console.log('✅ Empresa encontrada:');
          console.log('   ID:', empresa.id);
          console.log('   Nombre:', empresa.nombre);
          console.log('   Status:', empresa.status);
        } else {
          console.log('❌ Empresa no encontrada');
          
          // Listar todas las empresas
          const todas = await Empresa.findAll();
          console.log('   Empresas disponibles:');
          todas.forEach(e => {
            console.log(`     - ID:${e.id} empresa_id:"${e.empresa_id}" nombre:"${e.nombre}"`);
          });
        }
      } catch (error) {
        console.log('❌ Error buscando empresa:', error.message);
        console.log('Stack:', error.stack);
      }
    }

    // 4. Probar generar token
    console.log('\n4. Probando generar token...');
    try {
      const jwt = require('jsonwebtoken');
      const token = jwt.sign(
        { 
          id: usuario.id, 
          rol: usuario.rol, 
          empresaId: usuario.empresa_id 
        },
        process.env.JWT_SECRET || 'secreta',
        { expiresIn: '24h' }
      );
      console.log('✅ Token generado:', token.substring(0, 50) + '...');
    } catch (error) {
      console.log('❌ Error generando token:', error.message);
    }

  } catch (error) {
    console.error('\n❌ Error general:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugLogin();
