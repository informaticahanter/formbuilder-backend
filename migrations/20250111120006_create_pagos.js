exports.up = function(knex) {
  return knex.schema.createTable('pagos', table => {
    table.increments('id').primary();
    table.string('empresa_id', 50).notNullable();
    table.integer('plan_id').references('id').inTable('planes');
    table.integer('revisado_por').references('id').inTable('users');
    
    table.enu('metodo', ['transferencia', 'deposito', 'tarjeta', 'paypal', 'stripe', 'crypto']).notNullable();
    table.decimal('monto', 10, 2).notNullable();
    table.string('moneda', 3).defaultTo('USD');
    table.enu('periodo', ['mensual', 'anual', 'trimestral', 'semestral']).defaultTo('mensual');
    
    table.string('referencia_externa', 100);
    table.string('comprobante_url', 500);
    table.text('notas');
    
    table.enu('status', ['pendiente', 'aprobado', 'rechazado', 'procesando', 'error']).defaultTo('pendiente');
    table.text('motivo_rechazo');
    table.timestamp('fecha_peticion').defaultTo(knex.fn.now());
    table.timestamp('fecha_revision');
    table.timestamp('fecha_expiracion');
    
    table.jsonb('metadata').defaultTo('{}');
    table.jsonb('datos_transaccion').defaultTo('{}');
    
    table.timestamps(true, true);
    
    // Índices
    table.index('empresa_id');
    table.index('plan_id');
    table.index('status');
    table.index(['empresa_id', 'status']);
    table.index('fecha_peticion');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('pagos');
};
