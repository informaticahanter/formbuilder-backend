/**
 * fix-passwords.js
 * Detecta usuarios con contraseñas en texto plano y las hashea con bcrypt.
 * Las contraseñas hasheadas con bcrypt siempre comienzan con "$2b$" o "$2a$".
 * 
 * Uso: node scripts/fix-passwords.js [--dry-run]
 *   --dry-run  Solo muestra qué usuarios serían afectados, sin hacer cambios.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../db/knex');

const isDryRun = process.argv.includes('--dry-run');

function isBcryptHash(str) {
  return typeof str === 'string' && (str.startsWith('$2b$') || str.startsWith('$2a$') || str.startsWith('$2y$'));
}

async function fixPasswords() {
  console.log('==========================================');
  console.log('🔐 FIX PASSWORDS - Corrección de Contraseñas');
  console.log('==========================================');
  if (isDryRun) {
    console.log('⚠️  MODO DRY-RUN: No se harán cambios en la BD\n');
  }

  try {
    // 1. Obtener TODOS los usuarios
    const allUsers = await db('users').select('id', 'email', 'nombre', 'rol', 'password');
    console.log(`📋 Total de usuarios encontrados: ${allUsers.length}\n`);

    const plainTextUsers = [];
    const hashedUsers = [];
    const nullPasswordUsers = [];

    for (const user of allUsers) {
      if (!user.password) {
        nullPasswordUsers.push(user);
      } else if (isBcryptHash(user.password)) {
        hashedUsers.push(user);
      } else {
        plainTextUsers.push(user);
      }
    }

    console.log(`✅ Usuarios con hash bcrypt (OK):     ${hashedUsers.length}`);
    console.log(`❌ Usuarios con contraseña en claro:  ${plainTextUsers.length}`);
    console.log(`⚠️  Usuarios sin contraseña (null):   ${nullPasswordUsers.length}`);

    // 2. Mostrar usuarios problemáticos
    if (nullPasswordUsers.length > 0) {
      console.log('\n⚠️  USUARIOS SIN CONTRASEÑA (se les asignará "Cambiar123!" temporal):');
      nullPasswordUsers.forEach(u => {
        console.log(`   - [${u.id}] ${u.nombre} <${u.email}> (${u.rol})`);
      });
    }

    if (plainTextUsers.length > 0) {
      console.log('\n❌ USUARIOS CON CONTRASEÑA EN TEXTO PLANO (serán hasheadas):');
      plainTextUsers.forEach(u => {
        const preview = u.password.length > 20 
          ? u.password.substring(0, 20) + '...' 
          : u.password;
        console.log(`   - [${u.id}] ${u.nombre} <${u.email}> (${u.rol}) → "${preview}"`);
      });
    }

    if (isDryRun) {
      console.log('\n⚠️  DRY-RUN: No se realizaron cambios. Ejecuta sin --dry-run para aplicar.');
      return;
    }

    // 3. Hashear contraseñas en texto plano
    let fixedCount = 0;
    let errorCount = 0;

    if (plainTextUsers.length > 0) {
      console.log('\n🔄 Hasheando contraseñas en texto plano...');
      for (const user of plainTextUsers) {
        try {
          const newHash = bcrypt.hashSync(user.password, 10);
          await db('users').where({ id: user.id }).update({ password: newHash });
          console.log(`   ✅ [${user.id}] ${user.email} → hasheado`);
          fixedCount++;
        } catch (err) {
          console.error(`   ❌ [${user.id}] ${user.email} → ERROR: ${err.message}`);
          errorCount++;
        }
      }
    }

    // 4. Asignar contraseña temporal a usuarios sin contraseña
    if (nullPasswordUsers.length > 0) {
      const tempPassword = 'Cambiar123!';
      const tempHash = bcrypt.hashSync(tempPassword, 10);
      console.log('\n🔄 Asignando contraseña temporal a usuarios sin contraseña...');
      for (const user of nullPasswordUsers) {
        try {
          await db('users').where({ id: user.id }).update({ password: tempHash });
          console.log(`   ✅ [${user.id}] ${user.email} → contraseña temporal asignada: "${tempPassword}"`);
          fixedCount++;
        } catch (err) {
          console.error(`   ❌ [${user.id}] ${user.email} → ERROR: ${err.message}`);
          errorCount++;
        }
      }
    }

    // 5. Resumen final
    console.log('\n==========================================');
    console.log('📊 RESUMEN');
    console.log('==========================================');
    console.log(`✅ Usuarios corregidos:  ${fixedCount}`);
    console.log(`❌ Errores encontrados:  ${errorCount}`);
    console.log(`ℹ️  Ya estaban bien:     ${hashedUsers.length}`);

    if (fixedCount > 0) {
      console.log('\n⚠️  IMPORTANTE: Reinicia el backend para que los cambios surtan efecto.');
    }

    if (plainTextUsers.length === 0 && nullPasswordUsers.length === 0) {
      console.log('\n🎉 Todas las contraseñas ya estaban correctamente hasheadas. No se hicieron cambios.');
    }

  } catch (err) {
    console.error('❌ Error fatal en fix-passwords:', err);
    process.exit(1);
  } finally {
    await db.destroy();
    console.log('\n🔌 Conexión BD cerrada.');
  }
}

fixPasswords();
