/**
 * Migration: add_asignacion_to_formularios
 * Agrega columna JSONB 'asignacion' para controlar alcance del formulario.
 * tipo: 'empresa' | 'usuarios'
 * usuariosIds: number[]  (solo relevante cuando tipo = 'usuarios')
 */

exports.up = function(knex) {
  return knex.schema.alterTable('formularios', (table) => {
    table.jsonb('asignacion').defaultTo(JSON.stringify({ tipo: 'empresa', usuariosIds: [] }));
  });
};

exports.down = function(knex) {
  return knex.schema.alterTable('formularios', (table) => {
    table.dropColumn('asignacion');
  });
};
