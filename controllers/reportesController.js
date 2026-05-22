// controllers/reportesController.js - API endpoints para reportes
const Reportes = require('../db/queries/reportes');
const EmpresaPG = require('../models-pg/Empresa');

const reportesController = {
  
  // GET /api/reportes/dashboard-superadmin
  // Dashboard completo para SuperAdmin
  dashboardSuperAdmin: async (req, res) => {
    try {
      const [storage, crecimiento, mrr, churn, healthScores] = await Promise.all([
        Reportes.usoStorageEmpresas(),
        Reportes.crecimientoEmpresas(6),
        Reportes.calcularMRR(),
        Reportes.analisisChurn(3),
        Reportes.healthScoreEmpresas()
      ]);

      res.json({
        exito: true,
        data: {
          metricas_saas: {
            mrr: mrr.rows[0]?.mrr_total || 0,
            clientes_activos: mrr.rows[0]?.clientes_activos || 0,
            arpu: mrr.rows[0]?.arpu || 0,
            churn_rate: churn.rows[0]?.churn_rate_porcentaje || 0
          },
          crecimiento: crecimiento.rows,
          storage_alertas: storage.rows.filter(e => e.status_storage === 'ALERTA' || e.status_storage === 'EXCEDIDO'),
          empresas_saludables: healthScores.rows.filter(h => h.health_score >= 70).length,
          empresas_riesgo: healthScores.rows.filter(h => h.health_score < 40).length,
          health_scores_top: healthScores.rows.slice(0, 10)
        }
      });
    } catch (error) {
      console.error('Error en dashboardSuperAdmin:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/empresa/:empresaId/dashboard
  // Dashboard para Admin de empresa
  dashboardEmpresa: async (req, res) => {
    try {
      const { empresaId } = req.params;
      
      let targetEmpresaId = empresaId;
      let empresaRecord = null;
      if (!isNaN(empresaId)) {
        empresaRecord = await EmpresaPG.findById(Number(empresaId));
        if (empresaRecord) {
          targetEmpresaId = empresaRecord.empresa_id;
        }
      }
      
      // Verificar acceso - acepta coincidencia por slug O por ID numérico
      const userEmpId = req.user.empresa_id;
      const hasAccess =
        req.user.rol === 'superadmin' ||
        userEmpId === targetEmpresaId ||
        (empresaRecord && String(userEmpId) === String(empresaRecord.id));

      if (!hasAccess) {
        console.log('❌ dashboardEmpresa - Sin acceso:', { userEmpId, targetEmpresaId, empresaRecord: empresaRecord?.id });
        return res.status(403).json({ error: 'Sin acceso a esta empresa' });
      }

      const [limites, actividadForms, actividadUsers, camposPopulares] = await Promise.all([
        EmpresaPG.verificarLimites(targetEmpresaId),
        Reportes.actividadFormularios(targetEmpresaId, 30),
        Reportes.actividadUsuarios(targetEmpresaId, 30),
        Reportes.camposPopulares(targetEmpresaId)
      ]);

      // Calcular tendencia (comparar con mes anterior)
      const respuestasEsteMes = actividadForms.rows.reduce((sum, f) => sum + parseInt(f.respuestas_ultimos_30_dias || 0), 0);
      
      res.json({
        exito: true,
        data: {
          limites_plan: limites,
          uso_actual: {
            storage_mb: limites.storage.usado,
            storage_porcentaje: (limites.storage.usado / limites.storage.limite * 100).toFixed(1),
            usuarios: limites.usuarios.usado,
            formularios: limites.formularios.usado,
            formularios_activos: actividadForms.rows.filter(f => f.activo).length
          },
          actividad_30_dias: {
            total_respuestas: respuestasEsteMes,
            formularios_usados: actividadForms.rows.length,
            usuarios_activos: actividadUsers.rows.filter(u => u.estado === 'ACTIVO').length
          },
          formularios_top: actividadForms.rows.slice(0, 5),
          usuarios_top: actividadUsers.rows.slice(0, 5),
          campos_mas_usados: camposPopulares.rows.slice(0, 5)
        }
      });
    } catch (error) {
      console.error('Error en dashboardEmpresa:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/empresas/storage
  // Reporte de uso de storage para SuperAdmin
  reporteStorage: async (req, res) => {
    try {
      const data = await Reportes.usoStorageEmpresas();
      
      res.json({
        exito: true,
        data: data.rows,
        resumen: {
          total_empresas: data.rows.length,
          en_alerta: data.rows.filter(e => e.status_storage === 'ALERTA').length,
          excedidas: data.rows.filter(e => e.status_storage === 'EXCEDIDO').length,
          promedio_uso: (data.rows.reduce((sum, e) => sum + parseFloat(e.porcentaje_usado || 0), 0) / data.rows.length).toFixed(2)
        }
      });
    } catch (error) {
      console.error('Error en reporteStorage:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/empresas/churn-risk
  // Empresas en riesgo de churn
  reporteChurnRisk: async (req, res) => {
    try {
      const dias = parseInt(req.query.dias) || 30;
      const data = await Reportes.empresasRiesgoChurn(dias);
      
      res.json({
        exito: true,
        data: data.rows,
        meta: {
          dias_inactividad: dias,
          total_en_riesgo: data.rows.length,
          promedio_dias_inactivos: data.rows.length > 0 
            ? (data.rows.reduce((sum, e) => sum + parseFloat(e.dias_sin_acceso || 0), 0) / data.rows.length).toFixed(1)
            : 0
        }
      });
    } catch (error) {
      console.error('Error en reporteChurnRisk:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/financiero/ingresos
  // Reporte financiero de ingresos
  reporteIngresos: async (req, res) => {
    try {
      const meses = parseInt(req.query.meses) || 12;
      const data = await Reportes.ingresosPorPeriodo(meses);
      
      const totalAprobado = data.rows.reduce((sum, m) => sum + parseFloat(m.ingresos_aprobados || 0), 0);
      
      res.json({
        exito: true,
        data: data.rows,
        resumen: {
          periodo_meses: meses,
          total_ingresos_aprobados: totalAprobado,
          promedio_mensual: (totalAprobado / data.rows.length).toFixed(2),
          mejor_mes: data.rows.reduce((max, m) => parseFloat(m.ingresos_aprobados) > parseFloat(max.ingresos_aprobados) ? m : max, data.rows[0])
        }
      });
    } catch (error) {
      console.error('Error en reporteIngresos:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/financiero/mrr
  // Métricas MRR y ARPU
  reporteMRR: async (req, res) => {
    try {
      const [mrr, churn] = await Promise.all([
        Reportes.calcularMRR(),
        Reportes.analisisChurn(3)
      ]);
      
      res.json({
        exito: true,
        data: {
          mrr: {
            total: mrr.rows[0]?.mrr_total || 0,
            mensual: mrr.rows[0]?.mrr_mensual || 0,
            anual_convertido: mrr.rows[0]?.mrr_anual_convertido || 0
          },
          clientes: {
            activos: mrr.rows[0]?.clientes_activos || 0,
            arpu: mrr.rows[0]?.arpu || 0
          },
          churn: {
            rate_porcentaje: churn.rows[0]?.churn_rate_porcentaje || 0,
            clientes_perdidos: churn.rows[0]?.clientes_perdidos || 0
          }
        }
      });
    } catch (error) {
      console.error('Error en reporteMRR:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/formularios/populares
  // Formularios más usados en el marketplace
  reporteFormulariosPopulares: async (req, res) => {
    try {
      const limit = parseInt(req.query.limit) || 10;
      const data = await Reportes.formulariosMasRespondidos(limit);
      
      res.json({
        exito: true,
        data: data.rows,
        meta: {
          total_plantillas: data.rows.length,
          respuestas_totales: data.rows.reduce((sum, f) => sum + parseInt(f.total_respuestas || 0), 0)
        }
      });
    } catch (error) {
      console.error('Error en reporteFormulariosPopulares:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/formularios/:formularioId/analisis
  // Análisis detallado de un formulario específico
  analisisFormulario: async (req, res) => {
    try {
      const { formularioId } = req.params;
      const { campoId } = req.query;
      
      // Verificar acceso al formulario
      const FormularioPG = require('../models-pg/Formulario');
      const formulario = await FormularioPG.findById(formularioId);
      
      if (!formulario) {
        return res.status(404).json({ error: 'Formulario no encontrado' });
      }
      
      if (req.user.rol !== 'superadmin' && formulario.empresa_id !== req.user.empresa_id) {
        return res.status(403).json({ error: 'Sin acceso a este formulario' });
      }

      const [actividad, analisisNumerico] = await Promise.all([
        Reportes.actividadFormularios(formulario.empresa_id, 30),
        campoId ? Reportes.analisisDatosNumericos(formularioId, campoId) : null
      ]);

      const formData = actividad.rows.find(f => f.id === parseInt(formularioId));

      res.json({
        exito: true,
        data: {
          formulario: {
            id: formulario.id,
            titulo: formulario.titulo,
            total_respuestas: formData?.total_respuestas || 0,
            respuestas_ultimos_30_dias: formData?.respuestas_ultimos_30_dias || 0,
            usuarios_unicos: formData?.usuarios_unicos || 0
          },
          analisis_campo_numerico: analisisNumerico?.rows[0] || null
        }
      });
    } catch (error) {
      console.error('Error en analisisFormulario:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/feature-adoption
  // Qué características usan los clientes
  reporteFeatureAdoption: async (req, res) => {
    try {
      const data = await Reportes.featureAdoption();
      
      res.json({
        exito: true,
        data: data.rows,
        meta: {
          total_features: data.rows.length,
          top_feature: data.rows[0]
        }
      });
    } catch (error) {
      console.error('Error en reporteFeatureAdoption:', error);
      res.status(500).json({ error: 'Error generando reporte', detalle: error.message });
    }
  },

  // GET /api/reportes/empresa/:empresaId/sabana
  // Reporte de sábana de respuestas consolidadas de la empresa para Gerente
  getSabanaReporte: async (req, res) => {
    try {
      const { empresaId } = req.params;
      const { formularioId, usuarioId, fechaInicio, fechaFin } = req.query;

      let targetEmpresaId = empresaId;
      let empresaRecord = null;
      if (!isNaN(empresaId)) {
        empresaRecord = await EmpresaPG.findById(Number(empresaId));
        if (empresaRecord) {
          targetEmpresaId = empresaRecord.empresa_id;
        }
      } else {
        // Viene como slug directamente — buscar por empresa_id slug
        empresaRecord = await EmpresaPG.findByEmpresaId(empresaId);
      }

      // Verificar acceso - acepta coincidencia por slug O por ID numérico
      const userEmpId = req.user.empresa_id;
      const hasAccess =
        req.user.rol === 'superadmin' ||
        userEmpId === targetEmpresaId ||
        (empresaRecord && String(userEmpId) === String(empresaRecord.id));

      if (!hasAccess) {
        console.log('❌ getSabanaReporte - Sin acceso:', {
          userEmpId,
          targetEmpresaId,
          empresaRecordId: empresaRecord?.id,
          userRol: req.user.rol
        });
        return res.status(403).json({ error: 'Sin acceso a esta empresa' });
      }

      const db = require('../db/knex');

      // Construir lista de todos los valores posibles para empresa_id
      // (algunos registros usan el slug, otros el ID numérico como string)
      const posiblesEmpresaIds = new Set([String(empresaId), targetEmpresaId]);
      if (empresaRecord?.id) posiblesEmpresaIds.add(String(empresaRecord.id));
      if (empresaRecord?.empresa_id) posiblesEmpresaIds.add(empresaRecord.empresa_id);
      const empresaIdsArray = [...posiblesEmpresaIds].filter(Boolean);

      console.log('🔍 getSabanaReporte buscando con empresa_ids:', empresaIdsArray);

      let query = db('respuestas as r')
        .select(
          'r.id as respuesta_id',
          'r.formulario_id',
          'f.titulo as formulario_titulo',
          'f.campos as formulario_campos',
          'r.usuario_id',
          'u.nombre as usuario_nombre',
          'u.email as usuario_email',
          'r.datos',
          'r.archivos',
          'r.fecha_envio',
          'r.estado'
        )
        .leftJoin('formularios as f', 'f.id', 'r.formulario_id')
        .leftJoin('users as u', 'u.id', 'r.usuario_id')
        .whereIn('r.empresa_id', empresaIdsArray);

      // Aplicar filtros opcionales
      if (formularioId) {
        query = query.where('r.formulario_id', formularioId);
      }
      if (usuarioId) {
        query = query.where('r.usuario_id', usuarioId);
      }
      if (fechaInicio) {
        query = query.where('r.fecha_envio', '>=', new Date(fechaInicio));
      }
      if (fechaFin) {
        const fin = new Date(fechaFin);
        fin.setHours(23, 59, 59, 999);
        query = query.where('r.fecha_envio', '<=', fin);
      }

      query = query.orderBy('r.fecha_envio', 'desc');

      const respuestas = await query;

      // Parsear campos JSON en Postgres
      const dataProcesada = respuestas.map(r => ({
        ...r,
        datos: typeof r.datos === 'string' ? JSON.parse(r.datos) : r.datos,
        archivos: typeof r.archivos === 'string' ? JSON.parse(r.archivos) : r.archivos,
        formulario_campos: typeof r.formulario_campos === 'string' ? JSON.parse(r.formulario_campos) : r.formulario_campos
      }));

      res.json({
        exito: true,
        data: dataProcesada
      });
    } catch (error) {
      console.error('Error en getSabanaReporte:', error);
      res.status(500).json({ error: 'Error generando reporte sábana', detalle: error.message });
    }
  }
};

module.exports = reportesController;
