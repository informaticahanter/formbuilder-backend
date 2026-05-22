/**
 * Seed: Crear SuperAdmin en PostgreSQL
 * Uso: npx knex seed:run --knexfile knexfile.js --env development
 * Usa UPSERT (ON CONFLICT) para ser idempotente sin violar foreign keys.
 */

const bcrypt = require('bcryptjs');

exports.seed = async function (knex) {
  const passwordHash = bcrypt.hashSync('admin123', 10);

  // UPSERT: si ya existe el email, actualiza; si no, inserta
  await knex.raw(`
    INSERT INTO users (
      empresa_id, email, password, nombre, telefono,
      foto_url, rol, is_active, email_verificado,
      ultimo_acceso, permisos, metadata
    ) VALUES (
      'SISTEMA_GLOBAL', 'super@sistema.com', ?, 'Super Administrador', '+51 999 000 000',
      NULL, 'superadmin', true, false,
      NULL, '[]', '{}'
    )
    ON CONFLICT (email) DO UPDATE SET
      password         = EXCLUDED.password,
      nombre           = EXCLUDED.nombre,
      empresa_id       = EXCLUDED.empresa_id,
      rol              = EXCLUDED.rol,
      is_active        = EXCLUDED.is_active
  `, [passwordHash]);

  console.log('✅ SuperAdmin listo en PostgreSQL: super@sistema.com / admin123');
};
