// db/queries/test-reportes.js - Script para probar los reportes
const Reportes = require('./reportes');

async function probarReportes() {
  console.log('📊 PROBANDO QUERIES DE REPORTES\n');
  
  try {
    // 1. Uso de storage por empresas
    console.log('1️⃣ Uso de storage (top 5):');
    const storage = await Reportes.usoStorageEmpresas();
    storage.rows.slice(0, 5).forEach(e => {
      console.log(`   ${e.nombre}: ${e.porcentaje_usado}% (${e.status_storage})`);
    });
    
    // 2. Empresas en riesgo de churn
    console.log('\n2️⃣ Empresas en riesgo de churn (30 días sin acceso):');
    const churn = await Reportes.empresasRiesgoChurn(30);
    if (churn.rows.length === 0) {
      console.log('   ✅ Todas las empresas están activas');
    } else {
      churn.rows.slice(0, 3).forEach(e => {
        console.log(`   ⚠️  ${e.nombre}: ${Math.floor(e.dias_sin_acceso)} días sin acceso`);
      });
    }
    
    // 3. Crecimiento de empresas
    console.log('\n3️⃣ Crecimiento últimos 3 meses:');
    const crecimiento = await Reportes.crecimientoEmpresas(3);
    crecimiento.rows.forEach(m => {
      const mes = new Date(m.mes).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
      console.log(`   ${mes}: +${m.nuevas_empresas} empresas (${m.activas} activas, ${m.demo} demo)`);
    });
    
    // 4. Actividad de formularios (primera empresa)
    console.log('\n4️⃣ Formularios más activos (demo-empresa):');
    const forms = await Reportes.actividadFormularios('demo-empresa', 30);
    forms.rows.slice(0, 5).forEach(f => {
      console.log(`   ${f.titulo}: ${f.respuestas_ultimos_30_dias} respuestas`);
    });
    
    // 5. Campos populares
    console.log('\n5️⃣ Campos más usados (demo-empresa):');
    const campos = await Reportes.camposPopulares('demo-empresa');
    campos.rows.slice(0, 5).forEach(c => {
      console.log(`   ${c.tipo_campo} (${c.label}): ${c.frecuencia} veces`);
    });
    
    // 6. Ingresos
    console.log('\n6️⃣ Ingresos últimos 3 meses:');
    const ingresos = await Reportes.ingresosPorPeriodo(3);
    ingresos.rows.forEach(m => {
      const mes = new Date(m.mes).toLocaleDateString('es-ES', { month: 'short' });
      console.log(`   ${mes}: $${m.ingresos_aprobados} (${m.total_pagos} pagos)`);
    });
    
    // 7. MRR
    console.log('\n7️⃣ Métricas SaaS (MRR):');
    const mrr = await Reportes.calcularMRR();
    if (mrr.rows[0]) {
      console.log(`   MRR Total: $${mrr.rows[0].mrr_total || 0}`);
      console.log(`   Clientes Activos: ${mrr.rows[0].clientes_activos || 0}`);
      console.log(`   ARPU: $${mrr.rows[0].arpu || 0}`);
    }
    
    // 8. Health Score
    console.log('\n8️⃣ Health Score (top 5 empresas más saludables):');
    const health = await Reportes.healthScoreEmpresas();
    health.rows.slice(0, 5).forEach(h => {
      const barra = '█'.repeat(Math.floor(h.health_score / 10)) + '░'.repeat(10 - Math.floor(h.health_score / 10));
      console.log(`   ${h.nombre}: ${barra} ${h.health_score}/100`);
    });
    
    console.log('\n✅ Todos los reportes funcionan correctamente');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    process.exit(0);
  }
}

probarReportes();
