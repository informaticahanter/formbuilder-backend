exports.up = function(knex) {
  return knex.schema.createTable('users', table => {
    table.increments('id').primary();
    table.string('empresa_id', 50).notNullable();
    table.string('email', 255).unique().notNullable();
    table.string('password', 255).notNullable();
    table.string('nombre', 100);
    table.string('telefono', 20);
    table.string('foto_url', 500);
    table.enu('rol', ['superadmin', 'admin', 'gerente', 'empleado', 'auditor']).defaultTo('empleado');
    table.boolean('is_active').defaultTo(true);
    table.boolean('email_verificado').defaultTo(false);
    table.timestamp('ultimo_acceso');
    table.jsonb('permisos').defaultTo('[]');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamps(true, true);
    
    // Índices
    table.index('empresa_id');
    table.index('email');
    table.index(['empresa_id', 'is_active']);
    table.index(['empresa_id', 'rol']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('users');
};
