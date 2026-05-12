/**
 * Crear usuario SuperAdmin
 */

require('dotenv').config();
const db = require('./db/knex');
const bcrypt = require('bcryptjs');

async function createSuperAdmin() {
  try {
    console.log('👑 Creando usuario SuperAdmin...\n');

    const email = 'super@sistema.com';
    const password = 'admin123';
    const nombre = 'Super Administrador';

    // 1. Verificar si ya existe
    console.log('1. Verificando si el SuperAdmin ya existe...');
    const existingUser = await db('users').where({ email }).first();
    
    if (existingUser) {
      console.log('❌ El SuperAdmin ya existe:');
      console.log('   ID:', existingUser.id);
      console.log('   Email:', existingUser.email);
      console.log('   Rol:', existingUser.rol);
      
      // Actualizar contraseña si es necesario
      console.log('\n🔄 Actualizando contraseña...');
      const hashedPassword = bcrypt.hashSync(password, 10);
      
      await db('users')
        .where({ id: existingUser.id })
        .update({ 
          password: hashedPassword,
          nombre: nombre,
          rol: 'superadmin',
          empresa_id: 'SISTEMA_GLOBAL',
          is_active: true,
          email_verificado: true
        });
      
      console.log('✅ SuperAdmin actualizado exitosamente');
    } else {
      console.log('✅ El SuperAdmin no existe, creándolo...');
      
      // 2. Crear el usuario SuperAdmin
      const hashedPassword = bcrypt.hashSync(password, 10);
      
      const [newUser] = await db('users').insert({
        nombre: nombre,
        email: email,
        password: hashedPassword,
        rol: 'superadmin',
        empresa_id: 'SISTEMA_GLOBAL',
        is_active: true,
        email_verificado: true,
        permisos: JSON.stringify(['admin', 'superadmin', 'all_access']),
        metadata: JSON.stringify({
          creadoDesde: 'script',
          tipo: 'superadmin',
          creadoEn: new Date().toISOString()
        }),
        created_at: new Date(),
        updated_at: new Date()
      }).returning('*');
      
      console.log('✅ SuperAdmin creado exitosamente:');
      console.log('   ID:', newUser.id);
      console.log('   Email:', newUser.email);
      console.log('   Nombre:', newUser.nombre);
      console.log('   Rol:', newUser.rol);
      console.log('   Empresa ID:', newUser.empresa_id);
    }

    // 3. Verificar creación
    console.log('\n3. Verificando creación...');
    const verifyUser = await db('users').where({ email }).first();
    
    if (verifyUser) {
      console.log('✅ Verificación exitosa:');
      console.log('   Usuario encontrado:', verifyUser.nombre);
      console.log('   Rol:', verifyUser.rol);
      console.log('   Activo:', verifyUser.is_active ? 'Sí' : 'No');
      console.log('   Tiene contraseña:', verifyUser.password ? 'Sí' : 'No');
      
      // 4. Probar login
      console.log('\n4. Probando autenticación...');
      const isValidPassword = bcrypt.compareSync(password, verifyUser.password);
      console.log('   Contraseña válida:', isValidPassword ? '✅ Sí' : '❌ No');
      
      if (isValidPassword) {
        console.log('\n🎉 SUPERADMIN CREADO CORRECTAMENTE!');
        console.log('\n📋 Credenciales:');
        console.log('   Email:', email);
        console.log('   Password:', password);
        console.log('   Rol: SuperAdmin');
        console.log('\n🌐 Puedes iniciar sesión en:');
        console.log('   Frontend: http://localhost:5174');
        console.log('   Backend API: http://localhost:3000');
      }
    } else {
      console.log('❌ Error: No se pudo verificar la creación del usuario');
    }

  } catch (error) {
    console.error('\n❌ Error creando SuperAdmin:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

createSuperAdmin();
