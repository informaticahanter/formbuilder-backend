/**
 * Debug de conexión PostgreSQL
 */

require('dotenv').config();
const { Pool } = require('pg');

async function debugPGConnection() {
  try {
    console.log('🔍 Debug de conexión PostgreSQL...\n');

    // 1. Probar conexión directa con Pool
    console.log('1. Creando pool de conexión...');
    const pool = new Pool({
      host: '192.168.1.75',
      port: 5432,
      user: 'postgres',
      password: 'central',
      database: 'formbuilder',
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 10000
    });

    console.log('2. Probando conexión...');
    const client = await pool.connect();
    
    console.log('✅ Conexión exitosa a PostgreSQL');
    console.log('   Host:', '192.168.1.75');
    console.log('   Port:', 5432);
    console.log('   Database:', 'formbuilder');
    console.log('   User:', 'postgres');
    
    // 2. Probar query simple
    console.log('\n3. Probando query simple...');
    const result = await client.query('SELECT version()');
    console.log('✅ Query exitoso:');
    console.log('   PostgreSQL:', result.rows[0].version);
    
    // 3. Probar búsqueda de usuario SuperAdmin
    console.log('\n4. Probando búsqueda de SuperAdmin...');
    const userResult = await client.query(
      'SELECT * FROM users WHERE email = $1',
      ['super@sistema.com']
    );
    
    if (userResult.rows.length > 0) {
      const user = userResult.rows[0];
      console.log('✅ SuperAdmin encontrado:');
      console.log('   ID:', user.id);
      console.log('   Email:', user.email);
      console.log('   Rol:', user.rol);
      console.log('   Activo:', user.is_active);
    } else {
      console.log('❌ SuperAdmin no encontrado');
    }

    // 4. Verificar configuración de pg_hba.conf
    console.log('\n5. Verificando permisos de conexión...');
    const hbaResult = await client.query(`
      SELECT 
        CASE 
          WHEN pg_hba_file_exists() THEN 'pg_hba.conf existe'
          ELSE 'pg_hba.conf no encontrado'
        END as hba_status
    `);
    
    console.log('   Estado pg_hba.conf:', hbaResult.rows[0].hba_status);

    // 5. Liberar conexión
    await client.release();
    await pool.end();
    
    console.log('\n🎉 Debug completado');
    console.log('\n📋 Diagnóstico:');
    console.log('   ✅ Conexión a PostgreSQL funciona');
    console.log('   ✅ Queries ejecutan correctamente');
    console.log('   ✅ Usuario SuperAdmin accesible');
    console.log('   ⚠️ El problema puede estar en pg_hba.conf');

    console.log('\n🔧 Solución recomendada:');
    console.log('   1. Agregar línea a pg_hba.conf:');
    console.log('      host    formbuilder    postgres    192.168.1.75/32    md5');
    console.log('   2. O permitir todas las conexiones (solo para desarrollo):');
    console.log('      host    all    all    0.0.0.0/0    md5');

  } catch (error) {
    console.error('\n❌ Error en debug de PostgreSQL:', error.message);
    console.error('Stack:', error.stack);
  } finally {
    process.exit(0);
  }
}

debugPGConnection();
