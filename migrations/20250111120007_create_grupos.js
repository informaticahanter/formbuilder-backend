exports.up = function(knex) {
  return knex.schema.createTable('grupos', table => {
    table.increments('id').primary();
    table.string('empresa_id', 50).notNullable();
    table.string('nombre', 100).notNullable();
    table.text('descripcion');
    table.string('color', 7).defaultTo('#3B82F6');
    table.boolean('is_active').defaultTo(true);
    
    // JSONB para miembros (array de user_ids)
    table.jsonb('miembros').defaultTo('[]');
    table.jsonb('permisos').defaultTo('{}');
    table.jsonb('metadata').defaultTo('{}');
    
    table.timestamps(true, true);
    
    // Índices
    table.index('empresa_id');
    table.index(['empresa_id', 'is_active']);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('grupos');
};
