exports.up = function(knex) {
  return knex.schema.createTable('formularios', table => {
    table.increments('id').primary();
    table.string('titulo', 200).notNullable();
    table.text('descripcion');
    table.string('empresa_id', 50).notNullable();
    table.integer('creado_por').references('id').inTable('users');
    
    // JSONB para campos dinámicos - preserva flexibilidad de Mongo
    table.jsonb('campos').notNullable().defaultTo('[]');
    table.jsonb('configuracion').defaultTo('{}');
    table.jsonb('metadata').defaultTo('{}');
    
    table.boolean('activo').defaultTo(true);
    table.boolean('es_plantilla').defaultTo(false);
    table.string('categoria', 50);
    table.string('estado', 20).defaultTo('borrador'); // borrador, activo, archivado
    table.timestamp('publicado_en');
    table.timestamps(true, true);
    
    // Índices
    table.index('empresa_id');
    table.index(['empresa_id', 'activo']);
    table.index(['es_plantilla', 'categoria']);
    table.index('creado_por');
    
    // Índice GIN para búsquedas en JSONB
    table.index('campos', 'idx_formularios_campos_gin', 'GIN');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('formularios');
};
