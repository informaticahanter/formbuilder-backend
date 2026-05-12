# ENDPOINTS QA - Sistema Híbrido MongoDB ↔ PostgreSQL

## 🎯 Objetivo
Documentar todos los endpoints adaptados para el sistema híbrido con feature flags, listos para QA y testing.

## 📋 Controllers Adaptados

### ✅ AuthController (`/api/auth/*`)
| Endpoint | MongoDB | PostgreSQL | Feature Flag | Estado |
|----------|----------|------------|-------------|---------|
| `POST /api/auth/register` | ✅ | ✅ | `USE_POSTGRES_AUTH` | Listo |
| `POST /api/auth/login` | ✅ | ✅ | `USE_POSTGRES_AUTH` | Listo |
| `GET /api/auth/verify` | ✅ | ✅ | `USE_POSTGRES_AUTH` | Listo |
| `POST /api/auth/logout` | ✅ | ✅ | `USE_POSTGRES_AUTH` | Listo |

**Características:**
- 🔐 **Hashing de contraseñas** compatible
- 🔄 **Normalización de IDs** (`_id` ↔ `id`)
- 📧 **Mapeo de campos** (`empresaId` ↔ `empresa_id`)
- 🎫 **Detección automática** de base de datos

---

### ✅ EmpresaController (`/api/empresa/*`)
| Endpoint | MongoDB | PostgreSQL | Feature Flag | Estado |
|----------|----------|------------|-------------|---------|
| `GET /api/empresa/usage` | ✅ | ✅ | `USE_POSTGRES_EMPRESAS` | Listo |
| `GET /api/empresa/profile` | ✅ | ✅ | `USE_POSTGRES_EMPRESAS` | Listo |
| `PUT /api/empresa/profile` | ✅ | ✅ | `USE_POSTGRES_EMPRESAS` | Listo |
| `POST /api/empresa/branding` | ✅ | ✅ | `USE_POSTGRES_EMPRESAS` | Listo |

**Características:**
- 📊 **Storage tracking** (usados_storage ↔ usados.storage)
- 📈 **Límites del plan** (plan_config ↔ plan)
- 👥 **Contadores automáticos** (usuarios, formularios, storage)
- 🏢 **Incrementos específicos** por base de datos

---

### ✅ FormController (`/api/formularios/*`)
| Endpoint | MongoDB | PostgreSQL | Feature Flag | Estado |
|----------|----------|------------|-------------|---------|
| `POST /api/formularios` | ✅ | ✅ | `USE_POSTGRES_FORMULARIOS` | Listo |
| `GET /api/formularios` | ✅ | ✅ | `USE_POSTGRES_FORMULARIOS` | Listo |
| `GET /api/formularios/:id` | ✅ | ✅ | `USE_POSTGRES_FORMULARIOS` | Listo |
| `PUT /api/formularios/:id` | ✅ | ✅ | `USE_POSTGRES_FORMULARIOS` | Listo |
| `DELETE /api/formularios/:id` | ✅ | ✅ | `USE_POSTGRES_FORMULARIOS` | Listo |
| `PATCH /api/formularios/:id/activar` | ✅ | ✅ | `USE_POSTGRES_FORMULARIOS` | Listo |

**Características:**
- 📝 **Campos JSONB dinámicos** (core del negocio)
- 🏷️ **Validación de plantillas** (solo SuperAdmin)
- 🔄 **Soft delete** (marcar como inactivo)
- 🎛️ **Toggle activo/inactivo**
- 📋 **CRUD completo** con permisos por empresa

---

### ✅ RespuestaController (`/api/respuestas/*`)
| Endpoint | MongoDB | PostgreSQL | Feature Flag | Estado |
|----------|----------|------------|-------------|---------|
| `POST /api/respuestas` | ✅ | ✅ | `USE_POSTGRES_RESPUESTAS` | Listo |
| `GET /api/respuestas` | ✅ | ✅ | `USE_POSTGRES_RESPUESTAS` | Listo |
| `GET /api/respuestas/:id` | ✅ | ✅ | `USE_POSTGRES_RESPUESTAS` | Listo |
| `DELETE /api/respuestas/:id` | ✅ | ✅ | `USE_POSTGRES_RESPUESTAS` | Listo |

**Características:**
- 📎 **Datos JSONB dinámicos** (respuestas de usuarios)
- 📎 **Archivos adjuntos** (fotos, videos, documentos)
- 💾 **Storage tracking** (cálculo automático de MB)
- 📄 **Batch processing** (paginación y filtros)
- 🔐 **Permisos por empresa y rol**

---

## 🚀 Reportes (PostgreSQL Puro)

### ✅ ReportesController (`/api/reportes/*`)
| Endpoint | Base de Datos | Estado |
|----------|--------------|---------|
| `GET /api/reportes/dashboard-superadmin` | PostgreSQL | Listo |
| `GET /api/reportes/empresa/:id/dashboard` | PostgreSQL | Listo |
| `GET /api/reportes/empresas/storage` | PostgreSQL | Listo |
| `GET /api/reportes/empresas/churn-risk` | PostgreSQL | Listo |
| `GET /api/reportes/financiero/ingresos` | PostgreSQL | Listo |
| `GET /api/reportes/financiero/mrr` | PostgreSQL | Listo |
| `GET /api/reportes/formularios/populares` | PostgreSQL | Listo |
| `GET /api/reportes/formularios/:id/analisis` | PostgreSQL | Listo |
| `GET /api/reportes/feature-adoption` | PostgreSQL | Listo |

**Características:**
- 📊 **Métricas SaaS** (MRR, ARPU, Churn)
- 🏢 **Storage alerts** (empresas cerca del límite)
- 📈 **Crecimiento mensual** (nuevas empresas, usuarios)
- 💰 **Análisis financiero** (ingresos por período)
- 🎯 **Feature adoption** (qué usan los clientes)

---

## 🔧 Feature Flags System

### Configuración por Variables de Entorno
```bash
# Modo MongoDB (actual)
USE_POSTGRES=mongo npm start

# Modo PostgreSQL (completo)
USE_POSTGRES=postgres npm start

# Modo Híbrido (gradual)
npm start

# Migrar módulo específico
USE_POSTGRES_AUTH=postgres npm start
USE_POSTGRES_FORMULARIOS=postgres npm start
USE_POSTGRES_EMPRESAS=postgres npm start
```

### Flags por Módulo
| Módulo | Variable | Default | Descripción |
|---------|-----------|---------|-------------|
| Auth | `USE_POSTGRES_AUTH` | `mongo` | Login y registro |
| Empresas | `USE_POSTGRES_EMPRESAS` | `postgres` | Perfiles y límites |
| Formularios | `USE_POSTGRES_FORMULARIOS` | `mongo` | Creación y gestión |
| Respuestas | `USE_POSTGRES_RESPUESTAS` | `mongo` | Envío y listado |
| Pagos | `USE_POSTGRES_PAGOS` | `postgres` | Transacciones |
| Reportes | `USE_POSTGRES_REPORTES` | `postgres` | Analíticas (solo PG) |

---

## 🧪 Plan de Testing QA

### Fase 1: Testing Individual
```bash
# 1. Probar Auth con MongoDB
USE_POSTGRES_AUTH=mongo npm test

# 2. Probar Auth con PostgreSQL
USE_POSTGRES_AUTH=postgres npm test

# 3. Probar Empresas con PostgreSQL
USE_POSTGRES_EMPRESAS=postgres npm test

# 4. Probar Formularios con MongoDB
USE_POSTGRES_FORMULARIOS=mongo npm test

# 5. Probar Formularios con PostgreSQL
USE_POSTGRES_FORMULARIOS=postgres npm test

# 6. Probar Respuestas con MongoDB
USE_POSTGRES_RESPUESTAS=mongo npm test

# 7. Probar Respuestas con PostgreSQL
USE_POSTGRES_RESPUESTAS=postgres npm test
```

### Fase 2: Testing Híbrido
```bash
# 8. Modo híbrido completo
npm test

# 9. Migración gradual (Auth + Empresas → PostgreSQL)
USE_POSTGRES_AUTH=postgres USE_POSTGRES_EMPRESAS=postgres npm test

# 10. Solo formularios en MongoDB
USE_POSTGRES_FORMULARIOS=mongo npm test
```

### Fase 3: Testing de Producción
```bash
# 11. Todo PostgreSQL
USE_POSTGRES=postgres npm start

# 12. Validar integridad de datos
node scripts/verify-migration.js

# 13. Performance testing
npm run test:performance
```

---

## 🔍 Scripts de Verificación

### Scripts Disponibles
| Script | Propósito | Estado |
|--------|-------------|---------|
| `migrate-from-mongo.js` | Migración completa | ✅ Listo |
| `verify-migration.js` | Validación de datos | ⏳ Pendiente |
| `test-db-connection.js` | Conexión PostgreSQL | ✅ Listo |
| `test-reportes.js` | Testing de queries | ✅ Listo |

---

## 📊 Métricas de Éxito

### KPIs para QA
| Métrica | Objetivo | Medición |
|---------|-----------|-----------|
| **Funcionalidad** | 100% endpoints funcionando | Tests unitarios |
| **Performance** | <200ms respuesta | Load testing |
| **Compatibilidad** | 0 errores de mapeo | Testing cruzado |
| **Data Integrity** | 0 pérdida de datos | Scripts de verificación |
| **Rollback** | <5min switch | Feature flags |

---

## 🚨 Casos Críticos a Probar

### 1. Login/Registro
- [ ] **Hashing passwords** compatible entre bases
- [ ] **JWT tokens** válidos para ambas BD
- [ ] **Permisos** correctos por rol
- [ ] **Session management** estable

### 2. Formularios Dinámicos
- [ ] **Campos JSONB** se guardan correctamente
- [ ] **Validaciones** funcionan en ambas BD
- [ ] **Plantillas** solo para SuperAdmin
- [ ] **Soft delete** funciona en ambas BD

### 3. Respuestas con Archivos
- [ ] **Upload de archivos** funciona
- [ ] **Storage tracking** actualiza límites
- [ ] **JSONB datos** se procesan igual
- [ ] **Batch queries** funcionan en ambas BD

### 4. Feature Flags
- [ ] **Switch dinámico** sin reiniciar server
- [ ] **Fallback automático** a MongoDB si PG falla
- [ ] **Logging** de qué BD se usa por request
- [ ] **Métricas** de uso por flag

---

## 📝 Checklist de Deploy

### Pre-Deploy
- [ ] **Backup MongoDB** actual
- [ ] **Migración completa** ejecutada
- [ ] **Verificación de datos** exitosa
- [ ] **Tests automatizados** pasando
- [ ] **Feature flags** configurados para producción

### Post-Deploy
- [ ] **Monitor de errores** por base de datos
- [ ] **Métricas de performance** por endpoint
- [ ] **Alertas de storage** funcionando
- [ ] **Reportes generando** datos correctos

---

## 🎯 Ready for QA

**✅ Sistema Híbrido Implementado**
- 4 Controllers adaptados (Auth, Empresas, Formularios, Respuestas)
- Feature flags funcionando
- Queries de reportes PostgreSQL listas
- Scripts de migración y verificación

**🚀 Próximo Paso: Testing QA**
- Ejecutar plan de testing fase por fase
- Validar todos los endpoints
- Probar migración gradual con flags
- Verificar performance y data integrity

**📞 Contacto para Soporte QA:**
- Documentación completa en este archivo
- Scripts de testing disponibles
- Feature flags configurados para testing controlado
