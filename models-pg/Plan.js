// models-pg/Plan.js - Modelo Plan para PostgreSQL
const db = require('../db/knex');

class Plan {
  static async findAll(options = {}) {
    let query = db('planes');
    
    if (options.isPublico !== undefined) {
      query = query.where({ is_publico: options.isPublico });
    }
    
    if (options.isActive !== undefined) {
      query = query.where({ is_active: options.isActive });
    }
    
    const planes = await query.orderBy('orden', 'asc');
    return planes.map(p => this._parseJsonFields(p));
  }

  static async findById(id) {
    const plan = await db('planes').where({ id }).first();
    return this._parseJsonFields(plan);
  }

  static async findBySlug(slug) {
    const plan = await db('planes').where({ slug }).first();
    return this._parseJsonFields(plan);
  }

  static async findPublic() {
    return await this.findAll({ isPublico: true, isActive: true });
  }

  static async create(data) {
    const [plan] = await db('planes').insert({
      nombre: data.nombre,
      slug: data.slug,
      descripcion: data.descripcion,
      precio_mensual: data.precioMensual || 0,
      precio_anual: data.precioAnual || 0,
      is_active: data.isActive !== false,
      is_publico: data.isPublico !== false,
      orden: data.orden || 0,
      limites: JSON.stringify(data.limites || {
        usuarios: 5,
        formularios: 10,
        storage: 100,
        respuestas: 1000,
        grupos: 3
      }),
      caracteristicas: JSON.stringify(data.caracteristicas || []),
      metadata: JSON.stringify(data.metadata || {})
    }).returning('*');

    return this._parseJsonFields(plan);
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.nombre !== undefined) updateData.nombre = data.nombre;
    if (data.slug !== undefined) updateData.slug = data.slug;
    if (data.descripcion !== undefined) updateData.descripcion = data.descripcion;
    if (data.precioMensual !== undefined) updateData.precio_mensual = data.precioMensual;
    if (data.precioAnual !== undefined) updateData.precio_anual = data.precioAnual;
    if (data.isActive !== undefined) updateData.is_active = data.isActive;
    if (data.isPublico !== undefined) updateData.is_publico = data.isPublico;
    if (data.orden !== undefined) updateData.orden = data.orden;
    if (data.limites !== undefined) updateData.limites = JSON.stringify(data.limites);
    if (data.caracteristicas !== undefined) updateData.caracteristicas = JSON.stringify(data.caracteristicas);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);

    const [plan] = await db('planes')
      .where({ id })
      .update(updateData)
      .returning('*');

    return this._parseJsonFields(plan);
  }

  static async delete(id) {
    await db('planes').where({ id }).del();
    return true;
  }

  static async getDefaultLimits() {
    return {
      usuarios: 5,
      formularios: 10,
      storage: 100, // MB
      respuestas: 1000,
      grupos: 3
    };
  }

  static _parseJsonFields(plan) {
    if (!plan) return null;
    
    return {
      ...plan,
      _id: plan.id,
      precioMensual: plan.precio_mensual,
      precioAnual: plan.precio_anual,
      isActive: plan.is_active,
      isPublico: plan.is_publico,
      limites: typeof plan.limites === 'string' ? JSON.parse(plan.limites) : plan.limites,
      caracteristicas: typeof plan.caracteristicas === 'string' ? JSON.parse(plan.caracteristicas) : plan.caracteristicas,
      metadata: typeof plan.metadata === 'string' ? JSON.parse(plan.metadata) : plan.metadata
    };
  }
}

module.exports = Plan;
