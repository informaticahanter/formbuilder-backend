exports.up = function(knex) {
  return knex.schema.createTable('empresas', table => {
    table.increments('id').primary();
    table.string('empresa_id', 50).unique().notNullable();
    table.string('nombre', 100).notNullable();
    table.string('slug', 100).unique();
    table.string('email', 255).notNullable();
    table.string('password', 255).notNullable();
    table.enu('status', ['activa', 'suspendida', 'demo', 'pendiente', 'eliminada']).defaultTo('pendiente');
    table.text('motivo_suspension');
    table.timestamp('demo_expira');
    
    // JSONB para configuraciones flexibles
    table.jsonb('plan_config').defaultTo('{}');
    table.jsonb('usados').defaultTo('{"storage": 0, "usuarios": 0, "formularios": 0, "respuestas": 0, "grupos": 0}');
    table.jsonb('branding').defaultTo('{}');
    table.jsonb('contacto').defaultTo('{}');
    table.jsonb('configuracion').defaultTo('{}');
    table.jsonb('metadata').defaultTo('{}');
    
    table.timestamp('ultimo_acceso');
    table.timestamp('ultimo_pago');
    table.timestamps(true, true);
    
    // Índices
    table.index('empresa_id');
    table.index('status');
    table.index('email');
    table.index(['status', 'plan_config'], 'idx_empresa_status_plan');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('empresas');
};
