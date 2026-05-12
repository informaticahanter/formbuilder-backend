// models-pg/Cupon.js - Modelo Cupon para PostgreSQL
const db = require('../db/knex');

class Cupon {
  static async findAll(options = {}) {
    let query = db('cupones');
    
    if (options.isActive !== undefined) {
      query = query.where({ is_active: options.isActive });
    }
    
    if (options.validoAhora) {
      query = query.whereRaw('valido_desde <= NOW() AND (valido_hasta IS NULL OR valido_hasta >= NOW())');
    }

    return await query.orderBy('created_at', 'desc');
  }

  static async countActivos() {
    try {
      const count = await db('cupones')
        .where('is_active', true)
        .whereRaw('valido_desde <= NOW() AND (valido_hasta IS NULL OR valido_hasta >= NOW())')
        .count('* as total')
        .first();

      return parseInt(count.total) || 0;
    } catch (error) {
      console.error('Error en Cupon.countActivos:', error);
      // Si hay error, retornar 0 para que el endpoint funcione
      return 0;
    }
  }

  static async findById(id) {
    const cupon = await db('cupones').where({ id }).first();
    return this._parseJsonFields(cupon);
  }

  static async findByCodigo(codigo) {
    const cupon = await db('cupones').where({ codigo: codigo.toUpperCase() }).first();
    return this._parseJsonFields(cupon);
  }

  static async create(data) {
    const [cupon] = await db('cupones').insert({
      codigo: data.codigo.toUpperCase(),
      descripcion: data.descripcion,
      tipo: data.tipo, // 'porcentaje', 'monto_fijo', 'meses_extra'
      valor: data.valor,
      monto_minimo: data.montoMinimo || 0,
      monto_maximo: data.montoMaximo,
      usos_maximos: data.usosMaximos,
      usos_actuales: data.usosActuales || 0,
      usos_por_usuario: data.usosPorUsuario || 1,
      valido_desde: data.validoDesde || new Date(),
      valido_hasta: data.validoHasta,
      is_active: data.isActive !== false,
      planes_aplicables: JSON.stringify(data.planesAplicables || []),
      empresas_aplicables: JSON.stringify(data.empresasAplicables || []),
      metadata: JSON.stringify(data.metadata || {})
    }).returning('*');

    return this._parseJsonFields(cupon);
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.descripcion !== undefined) updateData.descripcion = data.descripcion;
    if (data.tipo !== undefined) updateData.tipo = data.tipo;
    if (data.valor !== undefined) updateData.valor = data.valor;
    if (data.montoMinimo !== undefined) updateData.monto_minimo = data.montoMinimo;
    if (data.montoMaximo !== undefined) updateData.monto_maximo = data.montoMaximo;
    if (data.usosMaximos !== undefined) updateData.usos_maximos = data.usosMaximos;
    if (data.usosActuales !== undefined) updateData.usos_actuales = data.usosActuales;
    if (data.usosPorUsuario !== undefined) updateData.usos_por_usuario = data.usosPorUsuario;
    if (data.validoDesde !== undefined) updateData.valido_desde = data.validoDesde;
    if (data.validoHasta !== undefined) updateData.valido_hasta = data.validoHasta;
    if (data.isActive !== undefined) updateData.is_active = data.isActive;
    if (data.planesAplicables !== undefined) updateData.planes_aplicables = JSON.stringify(data.planesAplicables);
    if (data.empresasAplicables !== undefined) updateData.empresas_aplicables = JSON.stringify(data.empresasAplicables);
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);

    const [cupon] = await db('cupones')
      .where({ id })
      .update(updateData)
      .returning('*');

    return this._parseJsonFields(cupon);
  }

  static async delete(id) {
    await db('cupones').where({ id }).del();
    return true;
  }

  // Incrementar uso del cupón
  static async incrementarUso(id) {
    await db('cupones')
      .where({ id })
      .increment('usos_actuales', 1);
    return await this.findById(id);
  }

  // Validar si cupón es aplicable
  static async validar(codigo, options = {}) {
    const cupon = await this.findByCodigo(codigo);
    
    if (!cupon) {
      return { valido: false, error: 'Cupón no encontrado' };
    }

    if (!cupon.is_active) {
      return { valido: false, error: 'Cupón inactivo' };
    }

    const ahora = new Date();
    if (cupon.valido_desde && new Date(cupon.valido_desde) > ahora) {
      return { valido: false, error: 'Cupón aún no válido' };
    }

    if (cupon.valido_hasta && new Date(cupon.valido_hasta) < ahora) {
      return { valido: false, error: 'Cupón expirado' };
    }

    if (cupon.usos_maximos && cupon.usos_actuales >= cupon.usos_maximos) {
      return { valido: false, error: 'Cupón agotado' };
    }

    if (options.monto && cupon.monto_minimo && options.monto < cupon.monto_minimo) {
      return { valido: false, error: `Monto mínimo: ${cupon.monto_minimo}` };
    }

    if (options.planId && cupon.planes_aplicables?.length > 0) {
      const planAplicable = cupon.planes_aplicables.includes(options.planId);
      if (!planAplicable) {
        return { valido: false, error: 'Cupón no aplica a este plan' };
      }
    }

    return { 
      valido: true, 
      cupon,
      descuento: this.calcularDescuento(cupon, options.monto)
    };
  }

  static calcularDescuento(cupon, monto) {
    if (!monto) return cupon.valor;

    switch (cupon.tipo) {
      case 'porcentaje':
        return (monto * cupon.valor) / 100;
      case 'monto_fijo':
        return Math.min(cupon.valor, monto);
      case 'meses_extra':
        return { tipo: 'meses', valor: cupon.valor };
      default:
        return 0;
    }
  }

  static _parseJsonFields(cupon) {
    if (!cupon) return null;
    
    return {
      ...cupon,
      planes_aplicables: typeof cupon.planes_aplicables === 'string' 
        ? JSON.parse(cupon.planes_aplicables) 
        : cupon.planes_aplicables,
      empresas_aplicables: typeof cupon.empresas_aplicables === 'string' 
        ? JSON.parse(cupon.empresas_aplicables) 
        : cupon.empresas_aplicables,
      metadata: typeof cupon.metadata === 'string' 
        ? JSON.parse(cupon.metadata) 
        : cupon.metadata
    };
  }
}

module.exports = Cupon;
