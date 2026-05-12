/**
 * Debug usuario en PostgreSQL
 */

require('dotenv').config();
const db = require('./db/knex');

async function debugUser() {
  try {
    console.log('🔍 Debug usuario PostgreSQL...\n');

    const email = 'gerente@demo-empresa.com';

    // 1. Buscar usuario directo en DB
    console.log('1. Buscando usuario en PostgreSQL...');
    const user = await db('users').where({ email }).first();
    
    if (user) {
      console.log('✅ Usuario encontrado:');
      console.log('   ID:', user.id);
      console.log('   Email:', user.email);
      console.log('   Nombre:', user.nombre);
      console.log('   Rol:', user.rol);
      console.log('   Empresa ID:', user.empresa_id);
      console.log('   Activo:', user.is_active);
      console.log('   Password:', user.password ? '✅ Tiene' : '❌ No tiene');
      console.log('   Password length:', user.password ? user.password.length : 'N/A');
      console.log('   Password starts with $2:', user.password ? user.password.startsWith('$2') : 'N/A');
      
      // 2. Verificar empresa
      console.log('\n2. Buscando empresa...');
      const empresa = await db('empresas').where({ empresa_id: user.empresa_id }).first();
      
      if (empresa) {
        console.log('✅ Empresa encontrada:');
        console.log('   ID:', empresa.id);
        console.log('   Nombre:', empresa.nombre);
        console.log('   Status:', empresa.status);
      } else {
        console.log('❌ Empresa no encontrada');
        
        // 3. Listar todas las empresas
        console.log('\n3. Todas las empresas:');
        const empresas = await db('empresas').select('empresa_id', 'nombre', 'status');
        empresas.forEach(e => {
          console.log(`   - ${e.empresa_id}: ${e.nombre} (${e.status})`);
        });
      }
      
      // 4. Probar bcrypt compare
      console.log('\n4. Probando bcrypt...');
      const bcrypt = require('bcryptjs');
      const testPassword = 'admin123';
      
      if (user.password) {
        console.log('   Password hash:', user.password.substring(0, 20) + '...');
        
        try {
          const isValid = await bcrypt.compare(testPassword, user.password);
          console.log('   ✅ bcrypt.compare result:', isValid);
        } catch (error) {
          console.log('   ❌ bcrypt.compare error:', error.message);
        }
        
        try {
          const isValidSync = bcrypt.compareSync(testPassword, user.password);
          console.log('   ✅ bcrypt.compareSync result:', isValidSync);
        } catch (error) {
          console.log('   ❌ bcrypt.compareSync error:', error.message);
        }
      }
      
    } else {
      console.log('❌ Usuario no encontrado');
      
      // Listar todos los usuarios
      console.log('\nTodos los usuarios:');
      const users = await db('users').select('id', 'email', 'nombre', 'rol', 'empresa_id');
      users.forEach(u => {
        console.log(`   - ${u.email}: ${u.nombre} (${u.rol}) - empresa: ${u.empresa_id}`);
      });
    }

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

debugUser();
