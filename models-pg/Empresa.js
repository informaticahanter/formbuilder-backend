// models-pg/Empresa.js - Modelo Empresa para PostgreSQL
const db = require('../db/knex');

class Empresa {
  static async findAll() {
    return await db('empresas').select('*');
  }

  static async findById(id) {
    return await db('empresas').where({ id }).first();
  }

  static async findByEmpresaId(empresaId) {
    return await db('empresas').where({ empresa_id: empresaId }).first();
  }

  static async findByEmail(email) {
    return await db('empresas').where({ email }).first();
  }

  static async create(data) {
    const [empresa] = await db('empresas').insert({
      empresa_id: data.empresaId,
      nombre: data.nombre,
      slug: data.slug,
      email: data.email,
      password: data.password,
      status: data.status || 'pendiente',
      motivo_suspension: data.motivoSuspension,
      demo_expira: data.demoExpira,
      plan_config: JSON.stringify(data.plan || {}),
      usados: JSON.stringify(data.usados || { storage: 0, usuarios: 0, formularios: 0, respuestas: 0, grupos: 0 }),
      branding: JSON.stringify(data.branding || {}),
      contacto: JSON.stringify(data.contacto || {}),
      configuracion: JSON.stringify(data.configuracion || {}),
      metadata: JSON.stringify(data.metadata || {}),
      ultimo_acceso: data.ultimoAcceso,
      ultimo_pago: data.ultimoPago
    }).returning('*');
    return empresa;
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.nombre !== undefined) updateData.nombre = data.nombre;
    if (data.slug !== undefined) updateData.slug = data.slug;
    if (data.email !== undefined) updateData.email = data.email;
    if (data.password !== undefined) updateData.password = data.password;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.motivoSuspension !== undefined) updateData.motivo_suspension = data.motivoSuspension;
    if (data.demoExpira !== undefined) updateData.demo_expira = data.demoExpira;
    if (data.plan !== undefined) updateData.plan_config = JSON.stringify(data.plan);
    if (data.usados !== undefined) updateData.usados = JSON.stringify(data.usados);
    if (data.branding !== undefined) updateData.branding = JSON.stringify(data.branding);
    if (data.contacto !== undefined) updateData.contacto = JSON.stringify(data.contacto);
    if (data.configuracion !== undefined) updateData.configuracion = JSON.stringify(data.configuracion);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);
    if (data.ultimoAcceso !== undefined) updateData.ultimo_acceso = data.ultimoAcceso;
    if (data.ultimoPago !== undefined) updateData.ultimo_pago = data.ultimoPago;

    const [empresa] = await db('empresas')
      .where({ id })
      .update(updateData)
      .returning('*');
    return empresa;
  }

  static async updateByEmpresaId(empresaId, data) {
    const empresa = await this.findByEmpresaId(empresaId);
    if (!empresa) return null;
    return await this.update(empresa.id, data);
  }

  static async delete(id) {
    await db('empresas').where({ id }).del();
    return true;
  }

  static async findByFilters(filters = {}, options = {}) {
    let query = db('empresas').select('*');
    
    // Aplicar filtros
    if (filters.status) {
      query = query.where('status', filters.status);
    }
    
    if (filters['plan.id']) {
      query = query.where('plan_config', 'LIKE', `%${filters['plan.id']}%`);
    }
    
    if (filters.$or && filters.$or.length > 0) {
      query = query.where(function() {
        filters.$or.forEach((condition, index) => {
          if (condition.nombre) {
            this.orWhere('nombre', 'ILIKE', `%${condition.nombre.$regex}%`);
          }
          if (condition.empresaId) {
            this.orWhere('empresa_id', 'ILIKE', `%${condition.empresaId.$regex}%`);
          }
          if (condition['contacto.emailFacturacion']) {
            this.orWhere('email', 'ILIKE', `%${condition['contacto.emailFacturacion'].$regex}%`);
          }
        });
      });
    }
    
    // Aplicar ordenamiento
    if (options.orderBy && options.orderBy.column) {
      const column = options.orderBy.column;
      const direction = options.orderBy.direction || 'asc';
      query = query.orderBy(column, direction);
    } else {
      query = query.orderBy('created_at', 'desc');
    }
    
    // Aplicar paginación
    if (options.limit) {
      query = query.limit(options.limit);
    }
    
    if (options.offset) {
      query = query.offset(options.offset);
    }
    
    const empresas = await query;
    
    // PostgreSQL con JSONB ya devuelve objetos parseados, no necesita JSON.parse
    return empresas.map(empresa => ({
      ...empresa,
      // Los campos JSONB ya vienen como objetos, no como strings
      plan_config: empresa.plan_config,
      usados: empresa.usados,
      branding: empresa.branding,
      contacto: empresa.contacto,
      configuracion: empresa.configuracion,
      metadata: empresa.metadata
    }));
  }

  static safeJsonParse(jsonString) {
    try {
      return jsonString ? JSON.parse(jsonString) : null;
    } catch (error) {
      console.error('❌ JSON parse error:', error.message);
      console.error('❌ Invalid data:', jsonString);
      console.error('❌ Data type:', typeof jsonString);
      return null;
    }
  }

  static async getMetrics() {
    try {
      // Métricas generales
      const [totalEmpresas, empresasActivas, empresasDemo, empresasSuspendidas, empresasPendiente] = await Promise.all([
        db('empresas').count('* as total').first(),
        db('empresas').where('status', 'activa').count('* as total').first(),
        db('empresas').where('status', 'demo').count('* as total').first(),
        db('empresas').where('status', 'suspendida').count('* as total').first(),
        db('empresas').where('status', 'pendiente_pago').count('* as total').first()
      ]);

      // Almacenamiento global
      const almacenamientoGlobal = await db('empresas')
        .select(db.raw(`
          COALESCE(SUM((usados->>'storage')::numeric), 0) as "totalUsado",
          COALESCE(AVG((usados->>'storage')::numeric), 0) as "promedioPorEmpresa",
          COALESCE(MAX((usados->>'storage')::numeric), 0) as "maxUsado"
        `))
        .first();

      return {
        totalEmpresas: parseInt(totalEmpresas.total) || 0,
        empresasActivas: parseInt(empresasActivas.total) || 0,
        empresasDemo: parseInt(empresasDemo.total) || 0,
        empresasSuspendidas: parseInt(empresasSuspendidas.total) || 0,
        empresasPendiente: parseInt(empresasPendiente.total) || 0,
        totalAlmacenamiento: parseFloat(almacenamientoGlobal.totalUsado) || 0
      };
    } catch (error) {
      console.error('Error en Empresa.getMetrics:', error);
      throw error;
    }
  }

  static async getEmpresasPorPlan() {
    try {
      const empresasPorPlan = await db('empresas')
        .select(
          db.raw(`(plan_config->>'nombre') as nombre`),
          db.raw('COUNT(*) as cantidad')
        )
        .whereNotNull('plan_config')
        .groupBy(db.raw('(plan_config->>\'nombre\')'))
        .orderBy(db.raw('COUNT(*)'), 'desc');

      return empresasPorPlan;
    } catch (error) {
      console.error('Error en Empresa.getEmpresasPorPlan:', error);
      throw error;
    }
  }

  static async getEmpresasPorStatus() {
    try {
      const empresasPorStatus = await db('empresas')
        .select('status')
        .select(db.raw('COUNT(*) as cantidad'))
        .groupBy('status')
        .orderBy(db.raw('COUNT(*)'), 'desc');

      return empresasPorStatus;
    } catch (error) {
      console.error('Error en Empresa.getEmpresasPorStatus:', error);
      throw error;
    }
  }

  static async getAlmacenamientoGlobal() {
    try {
      const resultado = await db('empresas')
        .select(
          db.raw('COALESCE(SUM((usados->>\'storage\')::numeric), 0) as "totalUsado"'),
          db.raw('COALESCE(AVG((usados->>\'storage\')::numeric), 0) as "promedioPorEmpresa"'),
          db.raw('COALESCE(MAX((usados->>\'storage\')::numeric), 0) as "maxUsado"')
        )
        .first();

      return resultado;
    } catch (error) {
      console.error('Error en Empresa.getAlmacenamientoGlobal:', error);
      throw error;
    }
  }

  static async countByFilters(filters = {}) {
    let query = db('empresas').count('* as total');
    
    // Aplicar los mismos filtros que findByFilters
    if (filters.status) {
      query = query.where('status', filters.status);
    }
    
    if (filters['plan.id']) {
      query = query.where('plan_config', 'LIKE', `%${filters['plan.id']}%`);
    }
    
    if (filters.$or && filters.$or.length > 0) {
      query = query.where(function() {
        filters.$or.forEach((condition) => {
          if (condition.nombre) {
            this.orWhere('nombre', 'ILIKE', `%${condition.nombre.$regex}%`);
          }
          if (condition.empresaId) {
            this.orWhere('empresa_id', 'ILIKE', `%${condition.empresaId.$regex}%`);
          }
          if (condition['contacto.emailFacturacion']) {
            this.orWhere('email', 'ILIKE', `%${condition['contacto.emailFacturacion'].$regex}%`);
          }
        });
      });
    }
    
    const result = await query.first();
    return parseInt(result.total);
  }

  // Verificar límites del plan
  static async verificarLimites(empresaId) {
    const empresa = await db('empresas')
      .where({ empresa_id: empresaId })
      .select(
        'id',
        db.raw("(usados->>'storage')::numeric as storage_usado"),
        db.raw("COALESCE((plan_config->'limites'->>'storage')::numeric, 100) as storage_limite"),
        db.raw("(usados->>'usuarios')::numeric as usuarios_usado"),
        db.raw("COALESCE((plan_config->'limites'->>'usuarios')::numeric, 5) as usuarios_limite"),
        db.raw("(usados->>'formularios')::numeric as formularios_usado"),
        db.raw("COALESCE((plan_config->'limites'->>'formularios')::numeric, 10) as formularios_limite"),
        db.raw("(usados->>'respuestas')::numeric as respuestas_usado"),
        db.raw("COALESCE((plan_config->'limites'->>'respuestas')::numeric, 1000) as respuestas_limite")
      )
      .first();

    if (!empresa) return null;

    return {
      storage: {
        usado: parseFloat(empresa.storage_usado) || 0,
        limite: parseFloat(empresa.storage_limite),
        excedido: parseFloat(empresa.storage_usado) >= parseFloat(empresa.storage_limite)
      },
      usuarios: {
        usado: parseFloat(empresa.usuarios_usado) || 0,
        limite: parseFloat(empresa.usuarios_limite),
        excedido: parseFloat(empresa.usuarios_usado) >= parseFloat(empresa.usuarios_limite)
      },
      formularios: {
        usado: parseFloat(empresa.formularios_usado) || 0,
        limite: parseFloat(empresa.formularios_limite),
        excedido: parseFloat(empresa.formularios_usado) >= parseFloat(empresa.formularios_limite)
      },
      respuestas: {
        usado: parseFloat(empresa.respuestas_usado) || 0,
        limite: parseFloat(empresa.respuestas_limite),
        excedido: parseFloat(empresa.respuestas_usado) >= parseFloat(empresa.respuestas_limite)
      }
    };
  }

  // Actualizar contadores de uso
  static async incrementarUsado(empresaId, campo, cantidad = 1) {
    // Primero intentar buscar por empresa_id string
    let empresa = await this.findByEmpresaId(empresaId);
    
    // Si no encuentra, intentar por ID numérico
    if (!empresa && !isNaN(empresaId)) {
      empresa = await this.findById(parseInt(empresaId));
    }
    
    if (!empresa) return null;

    await db('empresas')
      .where({ id: empresa.id })
      .update({
        usados: db.raw(`jsonb_set(usados, '{${campo}}', ((COALESCE((usados->>'${campo}')::numeric, 0) + ?)::text)::jsonb)`, [cantidad])
      });

    return await this.findById(empresa.id);
  }

  // Actualizar storage (especial porque viene en bytes)
  static async updateStorage(empresaId, bytesAdded) {
    const mbAdded = bytesAdded / (1024 * 1024);
    return await this.incrementarUsado(empresaId, 'storage', mbAdded);
  }

  // Métodos de negocio
  static async findActivas() {
    return await db('empresas').where({ status: 'activa' });
  }

  static async findByStatus(status) {
    return await db('empresas').where({ status });
  }

  static async countByStatus() {
    const result = await db('empresas')
      .select('status')
      .count('id as count')
      .groupBy('status');
    return result;
  }
}

module.exports = Empresa;
