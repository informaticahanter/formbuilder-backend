exports.up = function(knex) {
  return knex.schema.createTable('cupones', table => {
    table.increments('id').primary();
    table.string('codigo', 50).unique().notNullable();
    table.string('descripcion', 255);
    table.enu('tipo', ['porcentaje', 'monto_fijo', 'meses_extra']).notNullable();
    table.decimal('valor', 10, 2).notNullable();
    table.decimal('monto_minimo', 10, 2).defaultTo(0);
    table.decimal('monto_maximo', 10, 2);
    
    table.integer('usos_maximos');
    table.integer('usos_actuales').defaultTo(0);
    table.integer('usos_por_usuario').defaultTo(1);
    
    table.timestamp('valido_desde').defaultTo(knex.fn.now());
    table.timestamp('valido_hasta');
    table.boolean('is_active').defaultTo(true);
    
    // JSONB para restricciones y planes aplicables
    table.jsonb('planes_aplicables').defaultTo('[]');
    table.jsonb('empresas_aplicables').defaultTo('[]');
    table.jsonb('metadata').defaultTo('{}');
    
    table.timestamps(true, true);
    
    // Índices
    table.index('codigo');
    table.index(['is_active', 'valido_desde', 'valido_hasta']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('cupones');
};
