// db/queries/reportes.js - Queries SQL complejos para reportes analíticos
const db = require('../knex');

class ReportesQueries {
  
  // ============================================================================
  // REPORTES DE EMPRESAS (SaaS Analytics)
  // ============================================================================
  
  // Uso de storage por empresa - identifica cuáles están cerca del límite
  static async usoStorageEmpresas() {
    return await db.raw(`
      SELECT 
        e.empresa_id,
        e.nombre,
        (e.usados->>'storage')::numeric as storage_usado_mb,
        COALESCE((e.plan_config->'limites'->>'storage')::numeric, 100) as storage_limite_mb,
        ROUND(
          ((e.usados->>'storage')::numeric / NULLIF((e.plan_config->'limites'->>'storage')::numeric, 0)) * 100, 
          2
        ) as porcentaje_usado,
        CASE 
          WHEN (e.usados->>'storage')::numeric >= (e.plan_config->'limites'->>'storage')::numeric 
          THEN 'EXCEDIDO'
          WHEN (e.usados->>'storage')::numeric >= COALESCE((e.plan_config->'limites'->>'storage')::numeric, 100) * 0.9 
          THEN 'ALERTA'
          ELSE 'OK'
        END as status_storage,
        (e.usados->>'usuarios')::numeric as usuarios_usado,
        COALESCE((e.plan_config->'limites'->>'usuarios')::numeric, 5) as usuarios_limite,
        (e.usados->>'formularios')::numeric as formularios_usado,
        COALESCE((e.plan_config->'limites'->>'formularios')::numeric, 10) as formularios_limite,
        e.status,
        e.ultimo_acceso
      FROM empresas e
      WHERE e.status IN ('activa', 'demo')
      ORDER BY porcentaje_usado DESC
    `);
  }

  // Empresas con riesgo de churn (no acceden en X días)
  static async empresasRiesgoChurn(diasInactividad = 30) {
    return await db.raw(`
      SELECT 
        e.empresa_id,
        e.nombre,
        e.email,
        e.status,
        e.ultimo_acceso,
        EXTRACT(DAY FROM NOW() - e.ultimo_acceso) as dias_sin_acceso,
        (e.usados->>'usuarios')::numeric as usuarios_activos,
        COUNT(f.id) as total_formularios,
        COUNT(r.id) as total_respuestas_ultimos_30_dias
      FROM empresas e
      LEFT JOIN formularios f ON f.empresa_id = e.empresa_id AND f.activo = true
      LEFT JOIN respuestas r ON r.empresa_id = e.empresa_id 
        AND r.fecha_envio > NOW() - INTERVAL '30 days'
      WHERE e.status IN ('activa', 'demo')
        AND (e.ultimo_acceso IS NULL OR e.ultimo_acceso < NOW() - INTERVAL '${diasInactividad} days')
      GROUP BY e.id, e.empresa_id, e.nombre, e.email, e.status, e.ultimo_acceso, e.usados
      ORDER BY dias_sin_acceso DESC
    `);
  }

  // Crecimiento de empresas en el tiempo
  static async crecimientoEmpresas(meses = 6) {
    return await db.raw(`
      SELECT 
        DATE_TRUNC('month', created_at) as mes,
        COUNT(*) as nuevas_empresas,
        COUNT(CASE WHEN status = 'activa' THEN 1 END) as activas,
        COUNT(CASE WHEN status = 'demo' THEN 1 END) as demo,
        COUNT(CASE WHEN status = 'suspendida' THEN 1 END) as suspendidas
      FROM empresas
      WHERE created_at > NOW() - INTERVAL '${meses} months'
      GROUP BY DATE_TRUNC('month', created_at)
      ORDER BY mes DESC
    `);
  }

  // ============================================================================
  // REPORTES DE FORMULARIOS
  // ============================================================================
  
  // Actividad de formularios por empresa
  static async actividadFormularios(empresaId, dias = 30) {
    return await db.raw(`
      SELECT 
        f.id,
        f.titulo,
        f.activo,
        f.es_plantilla,
        f.created_at,
        COUNT(r.id) as total_respuestas,
        COUNT(CASE WHEN r.fecha_envio > NOW() - INTERVAL '${dias} days' THEN 1 END) as respuestas_ultimos_${dias}_dias,
        COUNT(DISTINCT r.usuario_id) as usuarios_unicos,
        MIN(r.fecha_envio) as primera_respuesta,
        MAX(r.fecha_envio) as ultima_respuesta,
        jsonb_array_length(f.campos) as total_campos
      FROM formularios f
      LEFT JOIN respuestas r ON r.formulario_id = f.id
      WHERE f.empresa_id = ?
      GROUP BY f.id, f.titulo, f.activo, f.es_plantilla, f.created_at, f.campos
      ORDER BY respuestas_ultimos_${dias}_dias DESC
    `, [empresaId]);
  }

  // Campos más usados en formularios (útil para analíticas)
  static async camposPopulares(empresaId) {
    return await db.raw(`
      SELECT 
        campo->>'tipo' as tipo_campo,
        campo->>'label' as label,
        COUNT(*) as frecuencia,
        COUNT(CASE WHEN campo->>'requerido' = 'true' THEN 1 END) as veces_requerido
      FROM formularios f,
           jsonb_array_elements(f.campos) as campo
      WHERE f.empresa_id = ?
        AND f.activo = true
      GROUP BY campo->>'tipo', campo->>'label'
      ORDER BY frecuencia DESC
      LIMIT 20
    `, [empresaId]);
  }

  // Formularios más respondidos (marketplace insights)
  static async formulariosMasRespondidos(limit = 10) {
    return await db.raw(`
      SELECT 
        f.id,
        f.titulo,
        f.categoria,
        f.es_plantilla,
        e.nombre as empresa_creadora,
        COUNT(r.id) as total_respuestas,
        COUNT(DISTINCT r.empresa_id) as empresas_usando,
        AVG(EXTRACT(EPOCH FROM (r.updated_at - r.created_at))/60) as tiempo_promedio_respuesta_minutos
      FROM formularios f
      JOIN empresas e ON e.empresa_id = f.empresa_id
      LEFT JOIN respuestas r ON r.formulario_id = f.id
      WHERE f.es_plantilla = true
        AND f.activo = true
      GROUP BY f.id, f.titulo, f.categoria, f.es_plantilla, e.nombre
      ORDER BY total_respuestas DESC
      LIMIT ?
    `, [limit]);
  }

  // ============================================================================
  // REPORTES DE RESPUESTAS / ACTIVIDAD
  // ============================================================================
  
  // Actividad de usuarios
  static async actividadUsuarios(empresaId, dias = 30) {
    return await db.raw(`
      SELECT 
        u.id,
        u.nombre,
        u.email,
        u.rol,
        u.is_active,
        COUNT(r.id) as total_respuestas,
        COUNT(DISTINCT r.formulario_id) as formularios_diferentes,
        MAX(r.fecha_envio) as ultima_actividad,
        EXTRACT(DAY FROM NOW() - MAX(r.fecha_envio)) as dias_desde_ultima_actividad,
        CASE 
          WHEN MAX(r.fecha_envio) > NOW() - INTERVAL '7 days' THEN 'ACTIVO'
          WHEN MAX(r.fecha_envio) > NOW() - INTERVAL '30 days' THEN 'INACTIVO'
          ELSE 'DORMANTE'
        END as estado,
        AVG(EXTRACT(EPOCH FROM (r.updated_at - r.created_at))) as tiempo_promedio_respuesta_segundos
      FROM users u
      LEFT JOIN respuestas r ON r.usuario_id = u.id
        AND r.fecha_envio > NOW() - INTERVAL '${dias} days'
      WHERE u.empresa_id = ?
      GROUP BY u.id, u.nombre, u.email, u.rol, u.is_active
      ORDER BY total_respuestas DESC
    `, [empresaId]);
  }

  // Respuestas en rango de fechas con agregaciones
  static async respuestasPorPeriodo(empresaId, fechaInicio, fechaFin) {
    return await db.raw(`
      SELECT 
        DATE_TRUNC('day', r.fecha_envio) as dia,
        COUNT(*) as total_respuestas,
        COUNT(DISTINCT r.usuario_id) as usuarios_activos,
        COUNT(DISTINCT r.formulario_id) as formularios_activos,
        jsonb_object_agg(
          f.titulo, 
          COUNT(*)
        ) FILTER (WHERE f.titulo IS NOT NULL) as respuestas_por_formulario
      FROM respuestas r
      LEFT JOIN formularios f ON f.id = r.formulario_id
      WHERE r.empresa_id = ?
        AND r.fecha_envio BETWEEN ? AND ?
      GROUP BY DATE_TRUNC('day', r.fecha_envio)
      ORDER BY dia DESC
    `, [empresaId, fechaInicio, fechaFin]);
  }

  // Análisis de datos de respuestas (ej: promedios de campos numéricos)
  static async analisisDatosNumericos(formularioId, campoId) {
    return await db.raw(`
      SELECT 
        COUNT(*) as total_respuestas,
        MIN((datos->>?)::numeric) as valor_minimo,
        MAX((datos->>?)::numeric) as valor_maximo,
        AVG((datos->>?)::numeric) as valor_promedio,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY (datos->>?)::numeric) as mediana,
        STDDEV((datos->>?)::numeric) as desviacion_estandar
      FROM respuestas
      WHERE formulario_id = ?
        AND datos->>? IS NOT NULL
        AND (datos->>?)::numeric IS NOT NULL
    `, [campoId, campoId, campoId, campoId, campoId, formularioId, campoId, campoId]);
  }

  // ============================================================================
  // REPORTES FINANCIEROS
  // ============================================================================
  
  // Ingresos mensuales/anuales
  static async ingresosPorPeriodo(meses = 12) {
    return await db.raw(`
      SELECT 
        DATE_TRUNC('month', p.fecha_peticion) as mes,
        COUNT(*) as total_pagos,
        SUM(CASE WHEN p.status = 'aprobado' THEN p.monto ELSE 0 END) as ingresos_aprobados,
        SUM(CASE WHEN p.status = 'pendiente' THEN p.monto ELSE 0 END) as ingresos_pendientes,
        SUM(CASE WHEN p.status = 'rechazado' THEN p.monto ELSE 0 END) as ingresos_rechazados,
        COUNT(DISTINCT p.empresa_id) as empresas_pagadoras,
        AVG(CASE WHEN p.status = 'aprobado' THEN p.monto END) as ticket_promedio
      FROM pagos p
      WHERE p.fecha_peticion > NOW() - INTERVAL '${meses} months'
      GROUP BY DATE_TRUNC('month', p.fecha_peticion)
      ORDER BY mes DESC
    `);
  }

  // MRR (Monthly Recurring Revenue) - Métrica SaaS clave
  static async calcularMRR() {
    return await db.raw(`
      WITH pagos_activos AS (
        SELECT 
          empresa_id,
          plan_id,
          monto,
          periodo,
          CASE 
            WHEN periodo = 'mensual' THEN monto
            WHEN periodo = 'anual' THEN monto / 12
            WHEN periodo = 'trimestral' THEN monto / 3
            WHEN periodo = 'semestral' THEN monto / 6
            ELSE monto
          END as mrr
        FROM pagos
        WHERE status = 'aprobado'
          AND fecha_peticion > NOW() - INTERVAL '1 year'
      )
      SELECT 
        SUM(mrr) as mrr_total,
        COUNT(DISTINCT empresa_id) as clientes_activos,
        AVG(mrr) as arpu, -- Average Revenue Per User
        SUM(CASE WHEN periodo = 'mensual' THEN mrr END) as mrr_mensual,
        SUM(CASE WHEN periodo = 'anual' THEN mrr END) as mrr_anual_convertido
      FROM pagos_activos
    `);
  }

  // Churn rate (clientes que dejaron de pagar)
  static async analisisChurn(meses = 3) {
    return await db.raw(`
      WITH clientes_activos AS (
        SELECT DISTINCT empresa_id
        FROM pagos
        WHERE status = 'aprobado'
          AND fecha_peticion > NOW() - INTERVAL '${meses} months'
      ),
      clientes_anteriores AS (
        SELECT DISTINCT empresa_id
        FROM pagos
        WHERE status = 'aprobado'
          AND fecha_peticion BETWEEN NOW() - INTERVAL '${meses * 2} months' AND NOW() - INTERVAL '${meses} months'
      )
      SELECT 
        (SELECT COUNT(*) FROM clientes_anteriores) as clientes_periodo_anterior,
        (SELECT COUNT(*) FROM clientes_activos) as clientes_periodo_actual,
        (SELECT COUNT(*) FROM clientes_anteriores) - (SELECT COUNT(*) FROM clientes_activos) as clientes_perdidos,
        ROUND(
          ((SELECT COUNT(*) FROM clientes_anteriores) - (SELECT COUNT(*) FROM clientes_activos))::numeric 
          / NULLIF((SELECT COUNT(*) FROM clientes_anteriores), 0) * 100, 
          2
        ) as churn_rate_porcentaje
    `);
  }

  // ============================================================================
  // REPORTES DE USO Y ADOPCIÓN
  // ============================================================================
  
  // Feature adoption (qué características usan más)
  static async featureAdoption() {
    return await db.raw(`
      SELECT 
        'formularios_con_campos_foto' as feature,
        COUNT(DISTINCT f.empresa_id) as empresas_usando,
        COUNT(*) as total_formularios
      FROM formularios f
      WHERE f.campos @> '[{"tipo": "foto"}]'::jsonb
      
      UNION ALL
      
      SELECT 
        'formularios_con_campos_gps' as feature,
        COUNT(DISTINCT f.empresa_id),
        COUNT(*)
      FROM formularios f
      WHERE f.campos @> '[{"tipo": "gps"}]'::jsonb
      
      UNION ALL
      
      SELECT 
        'formularios_con_campos_video' as feature,
        COUNT(DISTINCT f.empresa_id),
        COUNT(*)
      FROM formularios f
      WHERE f.campos @> '[{"tipo": "video"}]'::jsonb
      
      UNION ALL
      
      SELECT 
        'empresas_con_logo_custom' as feature,
        COUNT(DISTINCT e.empresa_id),
        COUNT(*)
      FROM empresas e
      WHERE e.branding->>'logo' IS NOT NULL
      
      ORDER BY empresas_usando DESC
    `);
  }

  // Health score de empresas (métrica compuesta)
  static async healthScoreEmpresas() {
    return await db.raw(`
      SELECT 
        e.empresa_id,
        e.nombre,
        e.status,
        -- Factor 1: Actividad reciente (0-40 puntos)
        CASE 
          WHEN e.ultimo_acceso > NOW() - INTERVAL '7 days' THEN 40
          WHEN e.ultimo_acceso > NOW() - INTERVAL '30 days' THEN 25
          WHEN e.ultimo_acceso > NOW() - INTERVAL '90 days' THEN 10
          ELSE 0
        END as puntos_actividad,
        
        -- Factor 2: Uso de formularios (0-30 puntos)
        LEAST(COUNT(f.id) * 3, 30) as puntos_formularios,
        
        -- Factor 3: Respuestas recientes (0-20 puntos)
        LEAST(COUNT(CASE WHEN r.fecha_envio > NOW() - INTERVAL '30 days' THEN 1 END) * 2, 20) as puntos_respuestas,
        
        -- Factor 4: Usuarios activos (0-10 puntos)
        LEAST((e.usados->>'usuarios')::numeric * 2, 10) as puntos_usuarios,
        
        -- Health Score total (0-100)
        CASE 
          WHEN e.status = 'suspendida' THEN 0
          ELSE 
            CASE WHEN e.ultimo_acceso > NOW() - INTERVAL '7 days' THEN 40 ELSE 
              CASE WHEN e.ultimo_acceso > NOW() - INTERVAL '30 days' THEN 25 ELSE 
                CASE WHEN e.ultimo_acceso > NOW() - INTERVAL '90 days' THEN 10 ELSE 0 END END END +
            LEAST(COUNT(f.id) * 3, 30) +
            LEAST(COUNT(CASE WHEN r.fecha_envio > NOW() - INTERVAL '30 days' THEN 1 END) * 2, 20) +
            LEAST((e.usados->>'usuarios')::numeric * 2, 10)
        END as health_score
        
      FROM empresas e
      LEFT JOIN formularios f ON f.empresa_id = e.empresa_id AND f.activo = true
      LEFT JOIN respuestas r ON r.empresa_id = e.empresa_id
      WHERE e.status IN ('activa', 'demo')
      GROUP BY e.id, e.empresa_id, e.nombre, e.status, e.ultimo_acceso, e.usados
      ORDER BY health_score DESC
    `);
  }
}

module.exports = ReportesQueries;
