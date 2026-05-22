const db = require('../db/knex');

async function run() {
  try {
    // Ver columnas de la tabla formularios
    const cols = await db.raw(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'formularios'
      ORDER BY ordinal_position
    `);
    console.log('COLUMNAS de formularios:');
    cols.rows.forEach(c => console.log(`  ${c.column_name} | ${c.data_type} | nullable:${c.is_nullable}`));

    // Ver un formulario de muestra
    const sample = await db('formularios').select('id','titulo','empresa_id','creado_por','activo','estado','es_plantilla').limit(3);
    console.log('\nSAMPLE formularios:');
    console.log(JSON.stringify(sample, null, 2));

    // Ver columnas de users para saber qué campos tiene
    const userCols = await db.raw(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'users'
      ORDER BY ordinal_position
    `);
    console.log('\nCOLUMNAS de users:');
    userCols.rows.forEach(c => console.log(`  ${c.column_name} | ${c.data_type}`));
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await db.destroy();
  }
}

run();
