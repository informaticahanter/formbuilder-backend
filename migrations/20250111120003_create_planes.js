exports.up = function(knex) {
  return knex.schema.createTable('planes', table => {
    table.increments('id').primary();
    table.string('nombre', 50).unique().notNullable();
    table.string('slug', 50).unique().notNullable();
    table.text('descripcion');
    table.decimal('precio_mensual', 10, 2).defaultTo(0);
    table.decimal('precio_anual', 10, 2).defaultTo(0);
    table.boolean('is_active').defaultTo(true);
    table.boolean('is_publico').defaultTo(true);
    table.integer('orden').defaultTo(0);
    
    // JSONB para configuraciones
    table.jsonb('limites').defaultTo('{"usuarios": 5, "formularios": 10, "storage": 100, "respuestas": 1000, "grupos": 3}');
    table.jsonb('caracteristicas').defaultTo('[]');
    table.jsonb('metadata').defaultTo('{}');
    
    table.timestamps(true, true);
    
    // Índices
    table.index('slug');
    table.index(['is_active', 'is_publico']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('planes');
};
