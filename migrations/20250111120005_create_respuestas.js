exports.up = function(knex) {
  return knex.schema.createTable('respuestas', table => {
    table.increments('id').primary();
    table.integer('formulario_id').references('id').inTable('formularios');
    table.string('empresa_id', 50).notNullable();
    table.integer('usuario_id').references('id').inTable('users');
    
    // JSONB para datos dinámicos - cualquier estructura según formulario
    table.jsonb('datos').notNullable().defaultTo('{}');
    table.jsonb('archivos').defaultTo('[]');  // Metadatos de archivos subidos
    table.jsonb('metadata').defaultTo('{}');  // IP, device, location, etc.
    
    table.timestamp('fecha_envio').defaultTo(knex.fn.now());
    table.string('estado', 20).defaultTo('completada'); // completada, parcial, error
    table.timestamps(true, true);
    
    // Índices
    table.index('formulario_id');
    table.index('empresa_id');
    table.index('usuario_id');
    table.index(['formulario_id', 'empresa_id']);
    table.index('fecha_envio');
    
    // Índice GIN para búsquedas en datos JSONB
    table.index('datos', 'idx_respuestas_datos_gin', 'GIN');
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('respuestas');
};
