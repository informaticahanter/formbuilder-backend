/**
 * Debug directo del controller
 */

require('dotenv').config();

// Simular el controller directamente
const User = require('./models-pg/User');
const Empresa = require('./models-pg/Empresa');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

async function debugController() {
  try {
    console.log('🔍 Debug directo del controller...\n');

    const email = 'gerente@demo-empresa.com';
    const password = 'admin123';

    // 1. Buscar usuario
    console.log('1. Buscando usuario...');
    const usuario = await User.findByEmail(email);
    
    if (!usuario) {
      console.log('❌ Usuario no encontrado');
      return;
    }

    console.log('✅ Usuario encontrado');
    console.log('   ID:', usuario.id);
    console.log('   Email:', usuario.email);
    console.log('   Rol:', usuario.rol);
    console.log('   Empresa ID:', usuario.empresa_id);
    console.log('   Activo:', usuario.is_active);

    // 2. Verificar contraseña
    console.log('\n2. Verificando contraseña...');
    const passwordHash = usuario.password;
    if (!passwordHash) {
      console.log('❌ Usuario sin contraseña');
      return;
    }
    
    const esValida = await bcrypt.compare(password, passwordHash);
    console.log('   Contraseña válida:', esValida);
    
    if (!esValida) {
      console.log('❌ Contraseña inválida');
      return;
    }

    // 3. Buscar empresa
    console.log('\n3. Buscando empresa...');
    let empresa = null;
    
    if (usuario.rol === 'superadmin' && usuario.empresa_id === 'SISTEMA_GLOBAL') {
      console.log('🏢 SuperAdmin detectado');
    } else {
      console.log('   empresa_id del usuario:', usuario.empresa_id);
      
      // Buscar por ID primero
      const empresaPorId = await Empresa.findById(usuario.empresa_id);
      if (empresaPorId) {
        empresa = empresaPorId;
        console.log('✅ Empresa encontrada por ID');
      } else {
        // Buscar por empresa_id string
        empresa = await Empresa.findByEmpresaId(usuario.empresa_id);
        console.log(empresa ? '✅ Empresa encontrada por empresa_id' : '❌ Empresa no encontrada');
      }
      
      if (!empresa) {
        console.log('❌ Empresa no encontrada - esto causaría el error');
        return;
      }

      console.log('   Empresa:', empresa.nombre);
      console.log('   Status:', empresa.status);
    }

    // 4. Actualizar último acceso
    console.log('\n4. Actualizando último acceso...');
    await User.update(usuario.id, { ultimo_acceso: new Date() });
    console.log('✅ Último acceso actualizado');

    // 5. Generar token
    console.log('\n5. Generando token...');
    const token = jwt.sign(
      { 
        id: usuario.id, 
        rol: usuario.rol, 
        empresaId: usuario.empresa_id 
      },
      process.env.JWT_SECRET || 'secreta',
      { expiresIn: '24h' }
    );
    console.log('✅ Token generado');

    // 6. Formatear respuesta
    console.log('\n6. Formateando respuesta...');
    const formatUserResponse = (user, empresa = null) => {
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

    const userResponse = formatUserResponse(usuario, empresa);
    console.log('✅ Respuesta formateada');

    // 7. Respuesta final
    const response = {
      exito: true,
      token,
      user: userResponse
    };

    console.log('\n🎉 LOGIN EXITOSO!');
    console.log('Response:', JSON.stringify(response, null, 2));

  } catch (error) {
    console.error('\n❌ Error en controller:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugController();
