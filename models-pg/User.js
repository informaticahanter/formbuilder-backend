// models-pg/User.js - Modelo User para PostgreSQL
const db = require('../db/knex');

class User {
  static async findAll() {
    return await db('users').select('*');
  }

  static async findById(id) {
    return await db('users').where({ id }).first();
  }

  static async findByEmpresaId(empresaId) {
    return await db('users').where({ empresa_id: empresaId });
  }

  static async findByEmail(email) {
    return await db('users').where({ email }).first();
  }

  static async countActive() {
    try {
      const count = await db('users')
        .where('is_active', true)
        .count('* as total')
        .first();

      return parseInt(count.total) || 0;
    } catch (error) {
      console.error('Error en User.countActive:', error);
      // Si hay error, retornar 0 para que el endpoint funcione
      return 0;
    }
  }

  static async create(data) {
    const [user] = await db('users').insert({
      empresa_id: data.empresaId,
      email: data.email,
      password: data.password,
      nombre: data.nombre,
      telefono: data.telefono,
      foto_url: data.foto,
      rol: data.rol || 'empleado',
      is_active: data.isActive !== false,
      email_verificado: data.emailVerificado || false,
      ultimo_acceso: data.ultimoAcceso,
      permisos: JSON.stringify(data.permisos || []),
      metadata: JSON.stringify(data.metadata || {})
    }).returning('*');
    return user;
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.email !== undefined) updateData.email = data.email;
    if (data.password !== undefined) updateData.password = data.password;
    if (data.nombre !== undefined) updateData.nombre = data.nombre;
    if (data.telefono !== undefined) updateData.telefono = data.telefono;
    if (data.foto !== undefined) updateData.foto_url = data.foto;
    if (data.rol !== undefined) updateData.rol = data.rol;
    if (data.isActive !== undefined) updateData.is_active = data.isActive;
    if (data.emailVerificado !== undefined) updateData.email_verificado = data.emailVerificado;
    if (data.ultimoAcceso !== undefined) updateData.ultimo_acceso = data.ultimoAcceso;
    if (data.ultimo_acceso !== undefined) updateData.ultimo_acceso = data.ultimo_acceso;
    if (data.permisos !== undefined) updateData.permisos = JSON.stringify(data.permisos);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);

    const [user] = await db('users')
      .where({ id })
      .update(updateData)
      .returning('*');
    return user;
  }

  static async delete(id) {
    await db('users').where({ id }).del();
    return true;
  }

  static async countByEmpresa(empresaId) {
    const result = await db('users')
      .where({ empresa_id: empresaId, is_active: true })
      .count('id as count')
      .first();
    return parseInt(result.count);
  }

  static async findByEmpresaAndRol(empresaId, rol) {
    return await db('users').where({ empresa_id: empresaId, rol });
  }

  static async updateUltimoAcceso(id) {
    await db('users')
      .where({ id })
      .update({ ultimo_acceso: new Date() });
    return true;
  }

  // Verificar si tiene permiso específico
  static async hasPermiso(userId, permiso) {
    const user = await this.findById(userId);
    if (!user || !user.permisos) return false;
    
    const permisos = typeof user.permisos === 'string' 
      ? JSON.parse(user.permisos) 
      : user.permisos;
    
    return permisos.includes(permiso) || permisos.includes('admin');
  }
}

module.exports = User;
