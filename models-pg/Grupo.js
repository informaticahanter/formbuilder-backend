// models-pg/Grupo.js - Modelo Grupo para PostgreSQL
const db = require('../db/knex');

class Grupo {
  static async findAll(options = {}) {
    let query = db('grupos');
    
    if (options.empresaId) {
      query = query.where({ empresa_id: options.empresaId });
    }
    
    if (options.isActive !== undefined) {
      query = query.where({ is_active: options.isActive });
    }

    return await query;
  }

  static async findById(id) {
    const grupo = await db('grupos').where({ id }).first();
    return this._parseJsonFields(grupo);
  }

  static async findByEmpresaId(empresaId) {
    const grupos = await db('grupos')
      .where({ empresa_id: empresaId, is_active: true });
    return grupos.map(g => this._parseJsonFields(g));
  }

  static async create(data) {
    const [grupo] = await db('grupos').insert({
      empresa_id: data.empresaId,
      nombre: data.nombre,
      descripcion: data.descripcion,
      color: data.color || '#3B82F6',
      is_active: data.isActive !== false,
      miembros: JSON.stringify(data.miembros || []),
      permisos: JSON.stringify(data.permisos || {}),
      metadata: JSON.stringify(data.metadata || {})
    }).returning('*');

    return this._parseJsonFields(grupo);
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.nombre !== undefined) updateData.nombre = data.nombre;
    if (data.descripcion !== undefined) updateData.descripcion = data.descripcion;
    if (data.color !== undefined) updateData.color = data.color;
    if (data.isActive !== undefined) updateData.is_active = data.isActive;
    if (data.miembros !== undefined) updateData.miembros = JSON.stringify(data.miembros);
    if (data.permisos !== undefined) updateData.permisos = JSON.stringify(data.permisos);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);

    const [grupo] = await db('grupos')
      .where({ id })
      .update(updateData)
      .returning('*');

    return this._parseJsonFields(grupo);
  }

  static async delete(id) {
    await db('grupos').where({ id }).del();
    return true;
  }

  static async countByEmpresa(empresaId) {
    const result = await db('grupos')
      .where({ empresa_id: empresaId, is_active: true })
      .count('id as count')
      .first();
    return parseInt(result.count);
  }

  // Agregar miembro al grupo
  static async agregarMiembro(id, userId) {
    const grupo = await this.findById(id);
    if (!grupo) return null;

    const miembros = grupo.miembros || [];
    if (!miembros.includes(userId)) {
      miembros.push(userId);
    }

    return await this.update(id, { miembros });
  }

  // Remover miembro del grupo
  static async removerMiembro(id, userId) {
    const grupo = await this.findById(id);
    if (!grupo) return null;

    const miembros = (grupo.miembros || []).filter(m => m !== userId);
    return await this.update(id, { miembros });
  }

  // Verificar si usuario es miembro
  static async esMiembro(id, userId) {
    const grupo = await this.findById(id);
    if (!grupo || !grupo.miembros) return false;
    
    return grupo.miembros.includes(userId);
  }

  // Encontrar grupos donde el usuario es miembro
  static async findByMiembro(empresaId, userId) {
    const grupos = await db.raw(`
      SELECT * FROM grupos
      WHERE empresa_id = ?
      AND is_active = true
      AND miembros @> ?::jsonb
    `, [empresaId, JSON.stringify([userId])]);

    return grupos.rows.map(g => this._parseJsonFields(g));
  }

  static _parseJsonFields(grupo) {
    if (!grupo) return null;
    
    return {
      ...grupo,
      miembros: typeof grupo.miembros === 'string' ? JSON.parse(grupo.miembros) : grupo.miembros,
      permisos: typeof grupo.permisos === 'string' ? JSON.parse(grupo.permisos) : grupo.permisos,
      metadata: typeof grupo.metadata === 'string' ? JSON.parse(grupo.metadata) : grupo.metadata
    };
  }
}

module.exports = Grupo;
