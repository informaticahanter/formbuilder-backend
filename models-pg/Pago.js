// models-pg/Pago.js - Modelo Pago para PostgreSQL
const db = require('../db/knex');

class Pago {
  static async findAll(options = {}) {
    let query = db('pagos');
    
    if (options.empresaId) {
      query = query.where({ empresa_id: options.empresaId });
    }
    
    if (options.status) {
      query = query.where({ status: options.status });
    }
    
    if (options.planId) {
      query = query.where({ plan_id: options.planId });
    }

    query = query.orderBy('fecha_peticion', 'desc');
    
    if (options.limit) {
      query = query.limit(options.limit);
    }
    
    if (options.offset) {
      query = query.offset(options.offset);
    }

    const pagos = await query;
    
    // Parsear campos JSON si es necesario
    return pagos.map(pago => ({
      ...pago,
      metadata: pago.metadata ? JSON.parse(pago.metadata) : null,
      datos_pago: pago.datos_pago ? JSON.parse(pago.datos_pago) : null
    }));
  }

  static async findById(id) {
    const pago = await db('pagos').where({ id }).first();
    if (!pago) return null;
    
    return {
      ...pago,
      metadata: pago.metadata ? JSON.parse(pago.metadata) : null,
      datos_pago: pago.datos_pago ? JSON.parse(pago.datos_pago) : null
    };
  }

  static async create(data) {
    const [pago] = await db('pagos').insert({
      empresa_id: data.empresaId,
      plan_id: data.planId,
      monto: data.monto,
      moneda: data.moneda || 'USD',
      status: data.status || 'pendiente',
      metodo: data.metodo || data.metodoPago || 'transferencia',
      periodo: data.periodo || 'mensual',
      referencia_externa: data.referenciaExterna || data.referenciaBancaria,
      comprobante_url: data.comprobanteUrl,
      notas: data.notas || data.notasSolicitante,
      fecha_peticion: data.fechaPeticion || new Date(),
      fecha_revision: data.fechaRevision,
      fecha_expiracion: data.fechaExpiracion,
      metadata: JSON.stringify(data.metadata || {}),
      datos_transaccion: JSON.stringify(data.datosTransaccion || data.datosPago || {})
    }).returning('*');
    
    return this._parseJsonFields(pago);
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.status !== undefined) updateData.status = data.status;
    if (data.fechaAprobacion !== undefined) updateData.fecha_aprobacion = data.fechaAprobacion;
    if (data.transactionId !== undefined) updateData.transaction_id = data.transactionId;
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);
    if (data.datosPago !== undefined) updateData.datos_pago = JSON.stringify(data.datosPago);

    const [pago] = await db('pagos')
      .where({ id })
      .update(updateData)
      .returning('*');
    
    return pago;
  }

  static async delete(id) {
    await db('pagos').where({ id }).del();
    return true;
  }

  static async getIngresosPorMes() {
    try {
      // Simplificar consulta sin usar updated_at para evitar GROUP BY
      const ingresos = await db('pagos')
        .select(
          db.raw('DATE_TRUNC(\'month\', created_at)::date as mes'),
          db.raw('SUM(monto) as total'),
          db.raw('COUNT(*) as cantidad')
        )
        .where('status', 'aprobado')
        .whereNotNull('created_at')
        .groupBy(db.raw('DATE_TRUNC(\'month\', created_at)::date'))
        .orderBy(db.raw('DATE_TRUNC(\'month\', created_at)::date'), 'desc')
        .limit(12);

      return ingresos.map(ingreso => ({
        año: new Date(ingreso.mes).getFullYear(),
        mes: new Date(ingreso.mes).getMonth() + 1,
        total: parseFloat(ingreso.total),
        cantidad: parseInt(ingreso.cantidad),
        periodo: ingreso.mes
      }));
    } catch (error) {
      console.error('Error en Pago.getIngresosPorMes:', error);
      // Si hay error, retornar array vacío para que el endpoint funcione
      return [];
    }
  }

  static async getMRR() {
    try {
      // MRR: Suma de pagos recurrentes mensuales aprobados
      const mrrData = await db('pagos')
        .select(
          db.raw('SUM(CASE WHEN periodo = \'mensual\' THEN monto ELSE monto/12 END) as mrr'),
          db.raw('COUNT(*) as total_pagos')
        )
        .where('status', 'aprobado')
        .where('periodo', 'mensual')
        .first();

      return {
        mrr: parseFloat(mrrData.mrr) || 0,
        totalPagos: parseInt(mrrData.total_pagos) || 0
      };
    } catch (error) {
      console.error('Error en Pago.getMRR:', error);
      // Si hay error, retornar valores por defecto
      return {
        mrr: 0,
        totalPagos: 0
      };
    }
  }

  static async getARR() {
    try {
      // ARR: Suma de pagos recurrentes anuales aprobados
      const arrData = await db('pagos')
        .select(
          db.raw('SUM(CASE WHEN periodo = \'anual\' THEN monto ELSE monto*12 END) as arr'),
          db.raw('COUNT(*) as total_pagos')
        )
        .where('status', 'aprobado')
        .first();

      return {
        arr: parseFloat(arrData.arr) || 0,
        totalPagos: parseInt(arrData.total_pagos) || 0
      };
    } catch (error) {
      console.error('Error en Pago.getARR:', error);
      // Si hay error, retornar valores por defecto
      return {
        arr: 0,
        totalPagos: 0
      };
    }
  }

  static async countByStatus() {
    try {
      const pagosPorStatus = await db('pagos')
        .select('status')
        .select(db.raw('COUNT(*) as cantidad'))
        .groupBy('status')
        .orderBy(db.raw('COUNT(*)'), 'desc');

      return pagosPorStatus;
    } catch (error) {
      console.error('Error en Pago.countByStatus:', error);
      throw error;
    }
  }

  static async update(id, data) {
    const updateData = {};
    
    if (data.metodo !== undefined) updateData.metodo = data.metodo;
    if (data.monto !== undefined) updateData.monto = data.monto;
    if (data.moneda !== undefined) updateData.moneda = data.moneda;
    if (data.periodo !== undefined) updateData.periodo = data.periodo;
    if (data.referenciaExterna !== undefined) updateData.referencia_externa = data.referenciaExterna;
    if (data.comprobanteUrl !== undefined) updateData.comprobante_url = data.comprobanteUrl;
    if (data.notas !== undefined) updateData.notas = data.notas;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.motivoRechazo !== undefined) updateData.motivo_rechazo = data.motivoRechazo;
    if (data.revisadoPor !== undefined) updateData.revisado_por = data.revisadoPor;
    if (data.fechaRevision !== undefined) updateData.fecha_revision = data.fechaRevision;
    if (data.fechaExpiracion !== undefined) updateData.fecha_expiracion = data.fechaExpiracion;
    if (data.metadata !== undefined) updateData.metadata = JSON.stringify(data.metadata);
    if (data.datosTransaccion !== undefined) updateData.datos_transaccion = JSON.stringify(data.datosTransaccion);

    const [pago] = await db('pagos')
      .where({ id })
      .update(updateData)
      .returning('*');

    return this._parseJsonFields(pago);
  }

  static async delete(id) {
    await db('pagos').where({ id }).del();
    return true;
  }

  static async countPendientes() {
    const result = await db('pagos')
      .where({ status: 'pendiente' })
      .count('id as count')
      .first();
    return parseInt(result.count);
  }

  static async getTotalRecaudado(fechaInicio, fechaFin) {
    const result = await db('pagos')
      .where({ status: 'aprobado' })
      .whereBetween('fecha_peticion', [fechaInicio, fechaFin])
      .sum('monto as total')
      .first();
    return parseFloat(result.total) || 0;
  }

  static async aprobar(id, revisadoPor) {
    const [pago] = await db('pagos')
      .where({ id })
      .update({
        status: 'aprobado',
        revisado_por: revisadoPor,
        fecha_revision: new Date()
      })
      .returning('*');
    
    return this._parseJsonFields(pago);
  }

  static async rechazar(id, revisadoPor, motivo) {
    const [pago] = await db('pagos')
      .where({ id })
      .update({
        status: 'rechazado',
        revisado_por: revisadoPor,
        fecha_revision: new Date(),
        motivo_rechazo: motivo
      })
      .returning('*');
    
    return this._parseJsonFields(pago);
  }

  static _parseJsonFields(pago) {
    if (!pago) return null;
    
    return {
      ...pago,
      metadata: typeof pago.metadata === 'string' ? JSON.parse(pago.metadata) : pago.metadata,
      datos_transaccion: typeof pago.datos_transaccion === 'string' ? JSON.parse(pago.datos_transaccion) : pago.datos_transaccion
    };
  }
}

module.exports = Pago;
