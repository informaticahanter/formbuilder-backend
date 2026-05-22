/**
 * test-form-save.js
 * Prueba end-to-end: login → crear formulario → verificar en DB
 * Uso: node test-form-save.js
 */

require('dotenv').config();
const db = require('./db/knex');
const bcrypt = require('bcryptjs');

const SUPERADMIN_EMAIL = 'super@sistema.com';
const SUPERADMIN_PASSWORD = 'admin123';

async function run() {
  console.log('\n🔍 TEST: Guardado de formularios en PostgreSQL\n');

  try {
    // ── 1. Verificar conexión ──────────────────────────────────
    console.log('1️⃣  Verificando conexión a PostgreSQL...');
    const conn = await db.raw('SELECT version()');
    console.log('   ✅', conn.rows[0].version.split(' ').slice(0, 2).join(' '));

    // ── 2. Verificar SuperAdmin ────────────────────────────────
    console.log('\n2️⃣  Verificando SuperAdmin...');
    const userRow = await db('users').where({ email: SUPERADMIN_EMAIL }).first();
    if (!userRow) {
      console.log('   ❌ SuperAdmin NO encontrado. Ejecuta: npx knex seed:run --knexfile knexfile.js');
      process.exit(1);
    }
    const passOk = await bcrypt.compare(SUPERADMIN_PASSWORD, userRow.password);
    console.log('   ✅ Usuario:', userRow.email, '| Rol:', userRow.rol, '| Password OK:', passOk);

    // ── 3. Verificar tabla formularios ─────────────────────────
    console.log('\n3️⃣  Verificando tabla formularios...');
    const cols = await db.raw(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'formularios'
      ORDER BY ordinal_position
    `);
    const colMap = {};
    cols.rows.forEach(c => {
      colMap[c.column_name] = c.data_type;
      console.log(`   • ${c.column_name.padEnd(20)} ${c.data_type}`);
    });

    const camposType = colMap['campos'];
    if (!camposType) {
      console.log('   ❌ Columna "campos" NO existe en la tabla formularios!');
      process.exit(1);
    }
    if (!['jsonb', 'json'].includes(camposType)) {
      console.log(`   ⚠️  Columna "campos" es tipo "${camposType}" (debería ser jsonb)`);
    } else {
      console.log('   ✅ Columna "campos" es tipo JSONB — correcto.');
    }

    // ── 4. Intentar insertar un formulario ─────────────────────
    console.log('\n4️⃣  Insertando formulario de prueba...');
    const campos = [
      { id: 'c1', tipo: 'texto_corto', label: 'Nombre', requerido: true }
    ];
    const [inserted] = await db('formularios').insert({
      titulo:       'TEST Formulario Diagnóstico',
      descripcion:  'Creado por test-form-save.js',
      empresa_id:   'SISTEMA_GLOBAL',
      creado_por:   userRow.id,
      campos:       JSON.stringify(campos),
      configuracion: JSON.stringify({}),
      metadata:     JSON.stringify({}),
      activo:       true,
      es_plantilla: false,
      estado:       'borrador'
    }).returning('*');

    console.log('   ✅ Formulario insertado exitosamente!');
    console.log('   • ID:', inserted.id);
    console.log('   • Título:', inserted.titulo);
    console.log('   • Empresa:', inserted.empresa_id);
    console.log('   • campos (parseado):', JSON.stringify(
      typeof inserted.campos === 'string' ? JSON.parse(inserted.campos) : inserted.campos
    ));

    // ── 5. Limpiar el registro de prueba ───────────────────────
    await db('formularios').where({ id: inserted.id }).del();
    console.log('\n5️⃣  Registro de prueba eliminado.');

    // ── 6. Verificar modelo Formulario.create ──────────────────
    console.log('\n6️⃣  Probando Formulario.create (modelo)...');
    const Formulario = require('./models-pg/Formulario');
    const form2 = await Formulario.create({
      titulo:      'TEST via Modelo',
      descripcion: 'Prueba del método create del modelo',
      empresaId:   'SISTEMA_GLOBAL',
      creadoPor:   userRow.id,
      campos:      campos,
      esPlantilla: false
    });
    console.log('   ✅ Formulario.create OK — ID:', form2.id);
    await db('formularios').where({ id: form2.id }).del();
    console.log('   🧹 Limpiado.');

    // ── Resultado ──────────────────────────────────────────────
    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║  ✅ TODO OK: El guardado de formularios  ║');
    console.log('║     funciona correctamente en PostgreSQL. ║');
    console.log('╚══════════════════════════════════════════╝\n');

  } catch (err) {
    console.error('\n❌ ERROR DETECTADO:', err.message);
    console.error('   Stack:', err.stack);
    console.log('\n💡 Posible causa:');
    if (err.message.includes('foreign key')) console.log('   → Restricción de foreign key en "creado_por"');
    if (err.message.includes('jsonb'))        console.log('   → Problema con tipo de dato JSONB');
    if (err.message.includes('connect'))      console.log('   → No se puede conectar a PostgreSQL');
  } finally {
    await db.destroy();
    process.exit(0);
  }
}

run();
