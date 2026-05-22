/**
 * Debug de conexión PostgreSQL - versión corregida
 *
 * Este script verifica la conectividad a la base de datos PostgreSQL,
 * ejecuta una consulta simple y comprueba que el usuario SuperAdmin exista.
 * Utiliza variables de entorno definidas en el archivo .env del proyecto
 * (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME).
 */
require('dotenv').config();
const { Pool } = require('pg');

async function debugPGConnection() {
  try {
    console.log('🔍 Iniciando debug de conexión PostgreSQL...\n');

    // 1. Crear pool de conexiones usando variables de entorno
    console.log('1. Creando pool de conexión...');
    const pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'central',
      database: process.env.DB_NAME || 'formbuilder',
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 10000,
    });

    // 2. Probar conexión simple
    console.log('2. Probando conexión...');
    const client = await pool.connect();
    console.log('✅ Conexión exitosa a PostgreSQL');
    console.log(`   Host: ${pool.options.host}`);
    console.log(`   Port: ${pool.options.port}`);
    console.log(`   Database: ${pool.options.database}`);
    console.log(`   User: ${pool.options.user}`);

    // 3. Ejecutar query simple
    console.log('\n3. Ejecutando query simple...');
    const versionRes = await client.query('SELECT version()');
    console.log('✅ Versión de PostgreSQL:', versionRes.rows[0].version);

    // 4. Verificar existencia del SuperAdmin
    console.log('\n4. Verificando SuperAdmin...');
    const userRes = await client.query(
      'SELECT * FROM users WHERE email = $1',
      ['super@sistema.com']
    );
    if (userRes.rows.length > 0) {
      const u = userRes.rows[0];
      console.log('✅ SuperAdmin encontrado:');
      console.log(`   ID: ${u.id}`);
      console.log(`   Email: ${u.email}`);
      console.log(`   Rol: ${u.rol}`);
      console.log(`   Activo: ${u.is_active}`);
    } else {
      console.warn('⚠️ SuperAdmin no encontrado en la tabla users');
    }

    // 5. Verificar pg_hba.conf (solo muestra si existe la función)
    console.log('\n5. Verificando pg_hba.conf...');
    try {
      const hbaRes = await client.query(`
        SELECT CASE WHEN pg_hba_file_exists() THEN 'pg_hba.conf existe' ELSE 'pg_hba.conf no encontrado' END AS status
      `);
      console.log('   Estado pg_hba.conf:', hbaRes.rows[0].status);
    } catch (e) {
      console.warn('⚠️ No se pudo consultar pg_hba.conf (posible versión antigua de PostgreSQL)');
    }

    // 6. Cerrar conexión
    await client.release();
    await pool.end();

    console.log('\n🎉 Debug completado');
    console.log('\n📋 Diagnóstico:');
    console.log('   ✅ Conexión y query funcionan');
    console.log('   ✅ SuperAdmin accesible (si está presente)');
    console.log('   ⚠️ Revisar pg_hba.conf si hay problemas de acceso externo');
    console.log('\n🔧 Sugerencia de solución (si corresponde):');
    console.log('   1. Añadir línea a pg_hba.conf para permitir host:');
    console.log('      host    formbuilder    postgres    <IP_CLIENTE>/32    md5');
    console.log('   2. Reiniciar PostgreSQL después de editar pg_hba.conf');
  } catch (err) {
    console.error('\n❌ Error durante el debug de PostgreSQL:', err.message);
    console.error(err.stack);
  } finally {
    process.exit(0);
  }
}

debugPGConnection();
