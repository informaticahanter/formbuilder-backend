// models-pg/Respuesta.js - Modelo Respuesta para PostgreSQL
const db = require('../db/knex');

class Respuesta {
  static async findAll() {
    return await db('respuestas').select('*');
  }

  static async findById(id) {
    const resp = await db('respuestas').where({ id }).first();
    return this._parseJsonFields(resp);
  }

  static async findByFormularioId(formularioId, options = {}) {
    let query = db('respuestas').where({ formulario_id: formularioId });
    
    if (options.empresaId) {
      query = query.where({ empresa_id: options.empresaId });
    }
    
    if (options.usuarioId) {
      query = query.where({ usuario_id: options.usuarioId });
    }

    query = query.orderBy('fecha_envio', 'desc');
    
    if (options.limit) {
      query = query.limit(options.limit);
    }
    
    if (options.offset) {
      query = query.offset(options.offset);
    }

    const respuestas = await query;
    return respuestas.map(r => this._parseJsonFields(r));
  }

  static async findByEmpresaId(empresaId, options = {}) {
    let query = db('respuestas').where({ empresa_id: empresaId });
    
    if (options.formularioId) {
      query = query.where({ formulario_id: options.formularioId });
    }
    
    if (options.usuarioId) {
      query = query.where({ usuario_id: options.usuarioId });
    }

    query = query.orderBy('fecha_envio', 'desc');
    
    if (options.limit) {
      query = query.limit(options.limit);
    }
    
    if (options.offset) {
      query = query.offset(options.offset);
    }

    const respuestas = await query;
    return respuestas.map(r => this._parseJsonFields(r));
  }

  static async create(data) {
    const [respuesta] = await db('respuestas').insert({
      formulario_id: data.formularioId,
      empresa_id: data.empresaId,
      usuario_id: data.usuarioId,
      datos: JSON.stringify(data.datos || {}),
      archivos: JSON.stringify(data.archivos || []),
      metadata: JSON.stringify(data.metadata || {}),
      fecha_envio: data.fechaEnvio || new Date(),
      estado: data.estado || 'completada'
    }).returning('*');

    return this._parseJsonFields(respuesta);
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.datos !== undefined) updateData.datos = JSON.stringify(data.datos);
    if (data.archivos !== undefined) updateData.archivos = JSON.stringify(data.archivos);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);
    if (data.estado !== undefined) updateData.estado = data.estado;

    const [respuesta] = await db('respuestas')
      .where({ id })
      .update(updateData)
      .returning('*');

    return this._parseJsonFields(respuesta);
  }

  static async delete(id) {
    await db('respuestas').where({ id }).del();
    return true;
  }

  static async countByFormulario(formularioId) {
    const result = await db('respuestas')
      .where({ formulario_id: formularioId })
      .count('id as count')
      .first();
    return parseInt(result.count);
  }

  static async countByEmpresa(empresaId) {
    const result = await db('respuestas')
      .where({ empresa_id: empresaId })
      .count('id as count')
      .first();
    return parseInt(result.count);
  }

  // Búsqueda en datos JSONB
  static async findByDato(formularioId, campoId, valor) {
    const respuestas = await db.raw(`
      SELECT * FROM respuestas
      WHERE formulario_id = ?
      AND datos->>? = ?
    `, [formularioId, campoId, valor]);

    return respuestas.rows.map(r => this._parseJsonFields(r));
  }

  // Agregaciones sobre datos JSONB
  static async sumarDatoNumerico(formularioId, campoId) {
    const result = await db.raw(`
      SELECT SUM((datos->>?)::numeric) as total
      FROM respuestas
      WHERE formulario_id = ?
      AND datos->>? IS NOT NULL
    `, [campoId, formularioId, campoId]);

    return parseFloat(result.rows[0]?.total) || 0;
  }

  // Métodos auxiliares
  static _parseJsonFields(respuesta) {
    if (!respuesta) return null;
    
    return {
      ...respuesta,
      datos: typeof respuesta.datos === 'string' ? JSON.parse(respuesta.datos) : respuesta.datos,
      archivos: typeof respuesta.archivos === 'string' ? JSON.parse(respuesta.archivos) : respuesta.archivos,
      metadata: typeof respuesta.metadata === 'string' ? JSON.parse(respuesta.metadata) : respuesta.metadata
    };
  }

  static getArchivosPorCampo(respuesta, campoId) {
    if (!respuesta.archivos) return [];
    const archivos = typeof respuesta.archivos === 'string' 
      ? JSON.parse(respuesta.archivos) 
      : respuesta.archivos;
    return archivos.filter(a => a.campoId === campoId);
  }

  static getValorCampo(respuesta, campoId) {
    if (!respuesta.datos) return null;
    const datos = typeof respuesta.datos === 'string' 
      ? JSON.parse(respuesta.datos) 
      : respuesta.datos;
    return datos[campoId];
  }
}

module.exports = Respuesta;
