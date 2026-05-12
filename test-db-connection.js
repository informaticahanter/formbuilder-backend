// test-db-connection.js - Script de prueba PostgreSQL
const { Pool } = require('pg');

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'central',
  database: 'postgres'
});

async function testConnection() {
  console.log('🔌 Probando conexión a PostgreSQL...\n');
  
  try {
    const client = await pool.connect();
    console.log('✅ Conexión exitosa');
    
    const versionResult = await client.query('SELECT version()');
    console.log('📦 PostgreSQL:', versionResult.rows[0].version.split(' ')[0]);
    
    const dbCheck = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'formbuilder'"
    );
    
    if (dbCheck.rowCount === 0) {
      await client.query('CREATE DATABASE formbuilder');
      console.log('✅ Base de datos "formbuilder" creada');
    } else {
      console.log('✅ Base de datos "formbuilder" ya existe');
    }
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_jsonb (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(100),
        datos JSONB,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    console.log('✅ Tabla de prueba creada');
    
    await client.query(`
      INSERT INTO test_jsonb (nombre, datos) 
      VALUES ('prueba', '{"tipo": "foto", "cantidad": 5, "activo": true}')
      ON CONFLICT DO NOTHING
    `);
    console.log('✅ Datos JSONB insertados');
    
    const result = await client.query(`
      SELECT 
        nombre,
        datos->>'tipo' as tipo,
        (datos->>'cantidad')::int as cantidad
      FROM test_jsonb
      WHERE datos->>'activo' = 'true'
    `);
    console.log('✅ Query JSONB funciona:', result.rows[0]);
    
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_test_jsonb_datos 
      ON test_jsonb USING GIN (datos)
    `);
    console.log('✅ Índice GIN creado');
    
    console.log('\n📊 Estado del Pool:');
    console.log('  - Total conexiones:', pool.totalCount);
    console.log('  - Conexiones libres:', pool.idleCount);
    console.log('  - Esperando:', pool.waitingCount);
    
    client.release();
    
    console.log('\n🎉 TODAS LAS PRUEBAS PASARON - PostgreSQL listo para migración');
    
  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    console.log('\n🔧 Posibles soluciones:');
    console.log('  1. Verificar que PostgreSQL service esté corriendo:');
    console.log('     - Windows: Win + R → services.msc → Buscar "PostgreSQL" → Iniciar');
    console.log('  2. Verificar contraseña (actual: "central")');
    console.log('  3. Verificar puerto 5432 no esté ocupado');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

testConnection();
