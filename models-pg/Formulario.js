// models-pg/Formulario.js - Modelo Formulario para PostgreSQL
const db = require('../db/knex');

class Formulario {
  static async findAll() {
    return await db('formularios').select('*');
  }

  static async findById(id) {
    const form = await db('formularios').where({ id }).first();
    if (form && form.campos) {
      form.campos = typeof form.campos === 'string' ? JSON.parse(form.campos) : form.campos;
    }
    return form;
  }

  static async findByFilters(filters = {}) {
    let query = db('formularios');
    
    // Si hay un empresa_id, filtramos por empresa, a menos que queramos ver todos (superadmin)
    if (filters.empresa_id) {
      query = query.where('empresa_id', filters.empresa_id);
    }
    
    if (filters.activo !== undefined) {
      query = query.where('activo', filters.activo);
    }
    
    if (filters.es_plantilla !== undefined) {
      query = query.where('es_plantilla', filters.es_plantilla);
    }
    
    query = query.orderBy('created_at', 'desc');

    const forms = await query;
    return forms.map(f => ({
      ...f,
      campos: typeof f.campos === 'string' ? JSON.parse(f.campos) : f.campos
    }));
  }

  static async findByEmpresaId(empresaId, options = {}) {
    let query = db('formularios').where({ empresa_id: empresaId });
    
    if (options.activo !== undefined) {
      query = query.where({ activo: options.activo });
    }
    
    if (options.esPlantilla !== undefined) {
      query = query.where({ es_plantilla: options.esPlantilla });
    }
    
    if (options.categoria) {
      query = query.where({ categoria: options.categoria });
    }

    const forms = await query;
    return forms.map(f => ({
      ...f,
      campos: typeof f.campos === 'string' ? JSON.parse(f.campos) : f.campos
    }));
  }

  static async findPlantillas(categoria = null) {
    let query = db('formularios').where({ es_plantilla: true, activo: true });
    
    if (categoria) {
      query = query.where({ categoria });
    }
    
    const forms = await query;
    return forms.map(f => ({
      ...f,
      campos: typeof f.campos === 'string' ? JSON.parse(f.campos) : f.campos
    }));
  }

  static async create(data) {
    const [form] = await db('formularios').insert({
      titulo: data.titulo,
      descripcion: data.descripcion,
      empresa_id: data.empresaId,
      creado_por: data.creadoPor,
      campos: JSON.stringify(data.campos || []),
      configuracion: JSON.stringify(data.configuracion || {}),
      metadata: JSON.stringify(data.metadata || {}),
      activo: data.activo !== false,
      es_plantilla: data.esPlantilla === true,
      categoria: data.categoria || null,
      estado: data.estado || 'borrador',
      publicado_en: data.publicadoEn,
      asignacion: JSON.stringify(data.asignacion || { tipo: 'empresa', usuariosIds: [] })
    }).returning('*');

    return {
      ...form,
      campos: typeof form.campos === 'string' ? JSON.parse(form.campos) : form.campos,
      asignacion: typeof form.asignacion === 'string' ? JSON.parse(form.asignacion) : (form.asignacion || { tipo: 'empresa', usuariosIds: [] })
    };
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.titulo !== undefined) updateData.titulo = data.titulo;
    if (data.descripcion !== undefined) updateData.descripcion = data.descripcion;
    if (data.campos !== undefined) updateData.campos = JSON.stringify(data.campos);
    if (data.configuracion !== undefined) updateData.configuracion = JSON.stringify(data.configuracion);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);
    if (data.activo !== undefined) updateData.activo = data.activo;
    if (data.esPlantilla !== undefined) updateData.es_plantilla = data.esPlantilla;
    if (data.es_plantilla !== undefined) updateData.es_plantilla = data.es_plantilla;
    if (data.categoria !== undefined) updateData.categoria = data.categoria;
    if (data.estado !== undefined) updateData.estado = data.estado;
    if (data.publicadoEn !== undefined) updateData.publicado_en = data.publicadoEn;
    if (data.asignacion !== undefined) updateData.asignacion = JSON.stringify(data.asignacion);

    updateData.updated_at = new Date();

    const [form] = await db('formularios')
      .where({ id })
      .update(updateData)
      .returning('*');

    return {
      ...form,
      campos: typeof form.campos === 'string' ? JSON.parse(form.campos) : form.campos,
      asignacion: typeof form.asignacion === 'string' ? JSON.parse(form.asignacion) : (form.asignacion || { tipo: 'empresa', usuariosIds: [] })
    };
  }

  static async delete(id) {
    await db('formularios').where({ id }).del();
    return true;
  }

  static async countByEmpresa(empresaId) {
    const result = await db('formularios')
      .where({ empresa_id: empresaId, activo: true })
      .count('id as count')
      .first();
    return parseInt(result.count);
  }

  // Buscar formularios que contengan un campo específico
  static async findByTipoCampo(empresaId, tipoCampo) {
    const forms = await db.raw(`
      SELECT * FROM formularios
      WHERE empresa_id = ?
      AND activo = true
      AND campos @> '[{"tipo": "${tipoCampo}"}]'::jsonb
    `, [empresaId]);

    return forms.rows.map(f => ({
      ...f,
      campos: typeof f.campos === 'string' ? JSON.parse(f.campos) : f.campos
    }));
  }

  // Obtener campos por tipo
  static getCamposPorTipo(form, tipo) {
    if (!form.campos) return [];
    const campos = typeof form.campos === 'string' ? JSON.parse(form.campos) : form.campos;
    return campos.filter(campo => campo.tipo === tipo);
  }

  // Validar datos contra campos del formulario
  static validarDatos(form, datos) {
    if (!form.campos) return { valido: true, errores: [] };
    
    const campos = typeof form.campos === 'string' ? JSON.parse(form.campos) : form.campos;
    const errores = [];
    
    for (const campo of campos) {
      if (campo.requerido && (!datos[campo.id] || datos[campo.id] === '')) {
        errores.push({
          campo: campo.id,
          mensaje: `El campo "${campo.label}" es requerido`
        });
      }
    }
    
    return {
      valido: errores.length === 0,
      errores
    };
  }
}

module.exports = Formulario;
