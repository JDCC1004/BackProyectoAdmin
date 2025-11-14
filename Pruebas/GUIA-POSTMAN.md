# Guía de Uso - Colección de Postman

## Cómo Importar la Colección

### Paso 1: Abrir Postman
1. Abre la aplicación **Postman** en tu computadora
2. Si no la tienes, descárgala desde: https://www.postman.com/downloads/

### Paso 2: Importar el Archivo
1. Click en el botón **"Import"** (esquina superior izquierda)
2. Arrastra el archivo `Postman-Collection.json` a la ventana
3. O click en **"Upload Files"** y selecciona el archivo
4. Click en **"Import"**

---

## Configuración Inicial

### Variables de la Colección

La colección incluye 2 variables que debes configurar:

| Variable | Valor por Defecto | Descripción |
|----------|-------------------|-------------|
| `baseUrl` | `http://localhost:3000/api` | URL base del servidor |
| `token` | (vacío) | Se guarda automáticamente al hacer login |

**Para cambiar la URL:**
1. Click derecho en la colección → **"Edit"**
2. Pestaña **"Variables"**
3. Cambia `baseUrl` si tu servidor usa otro puerto

---

## Autenticación (IMPORTANTE)

### Flujo de Autenticación

1. **Primero ejecuta "Login"** en la carpeta **Autenticación**
2. El token JWT se guarda **automáticamente** en la variable `{{token}}`
3. Todos los demás endpoints usan ese token en el header `Authorization`

### Datos de Login por Defecto

```json
{
    "email": "admin@example.com",
    "contraseña": "admin123"
}
```

⚠️ **Nota:** Debes tener este usuario creado en tu base de datos primero.

---

## Estructura de la Colección

La colección está organizada en 7 carpetas principales:

### 1. **Autenticación** (3 endpoints)
- `POST /auth/login` - Iniciar sesión
- `POST /auth/registro` - Registrar nuevo usuario
- `GET /auth/perfil` - Ver perfil del usuario autenticado

### 2. **Activos** (5 endpoints)
- `GET /activos` - Listar todos los activos
- `POST /activos` - Crear nuevo activo
- `GET /activos/:id` - Obtener activo específico
- `PUT /activos/:id` - Actualizar activo
- `DELETE /activos/:id` - Eliminar activo

### 3. **Licencias** (5 endpoints)
- `GET /licencias` - Listar licencias
- `POST /licencias` - Crear licencia
- `GET /licencias/:id` - Obtener licencia
- `PUT /licencias/:id` - Actualizar licencia
- `DELETE /licencias/:id` - Eliminar licencia

### 4. **Asignaciones** (4 endpoints)
- `GET /asignaciones` - Listar asignaciones
- `POST /asignaciones` - Crear asignación (asignar activo a empleado)
- `GET /asignaciones/:id` - Obtener asignación
- `PUT /asignaciones/:id` - Actualizar (registrar devolución)

### 5. **Usuarios** (6 endpoints)
- `GET /usuarios` - Listar usuarios (solo admin)
- `GET /usuarios/:id` - Obtener usuario
- `PUT /usuarios/:id` - Actualizar usuario
- `PUT /usuarios/:id/rol` - Cambiar rol (solo admin)
- `PUT /usuarios/:id/estado` - Cambiar estado (solo admin)
- `POST /usuarios/:id/cambiar-contraseña` - Cambiar contraseña

### 6. **Reportes** (6 endpoints)
- `GET /reportes/resumen` - Resumen general
- `GET /reportes/activos` - Reporte de activos
- `GET /reportes/licencias` - Reporte de licencias
- `GET /reportes/activos-por-empleado` - Activos por empleado
- `GET /reportes/mantenimiento` - Activos que necesitan mantenimiento
- `GET /reportes/analisis-costos` - Análisis de costos

### 7. **Alertas** (7 endpoints)
- `GET /alertas` - Listar alertas
- `GET /alertas/pendientes` - Alertas no leídas
- `GET /alertas/:id` - Obtener alerta
- `PATCH /alertas/:id/marcar-leida` - Marcar como leída
- `PATCH /alertas/marcar-todas/leidas` - Marcar todas como leídas
- `DELETE /alertas/:id` - Eliminar alerta
- `POST /alertas/generar-alertas-licencias` - Generar alertas automáticas

### 8. **Health Check** (1 endpoint)
- `GET /health` - Verificar estado del servidor

---

## Flujo de Pruebas Recomendado

### Paso 1: Verificar Servidor
```
GET /health
```
Debe retornar: `{ "message": "Servidor activo", "status": "OK" }`

### Paso 2: Autenticación
```
POST /auth/login
Body: { "email": "admin@example.com", "contraseña": "admin123" }
```
El token se guarda automáticamente

### Paso 3: Crear un Activo
```
POST /activos
Body: {
    "codigo_activo": "DESK-001",
    "nombre": "Computadora Dell",
    "categoria_id": 1,
    "estado": "disponible"
}
```

### Paso 4: Crear una Licencia
```
POST /licencias
Body: {
    "nombre_software": "Microsoft Office",
    "tipo_licencia": "Comercial",
    "fecha_adquisicion": "2025-01-01",
    "fecha_vencimiento": "2026-01-01"
}
```

### Paso 5: Crear Asignación
```
POST /asignaciones
Body: {
    "activo_id": 1,
    "empleado_id": 5,
    "fecha_entrega": "2025-11-08"
}
```

### Paso 6: Ver Reportes
```
GET /reportes/resumen
```

---

## Filtros y Parámetros

### Paginación (Disponible en todos los GET)
- `?pagina=1` - Número de página
- `?limite=20` - Registros por página

### Filtros por Endpoint

**Activos:**
- `?estado=disponible` - Filtrar por estado
- `?categoria_id=1` - Filtrar por categoría
- `?responsable_id=5` - Filtrar por responsable
- `?busqueda=laptop` - Búsqueda por nombre/código

**Licencias:**
- `?estado=vigente` - Filtrar por estado
- `?proveedor=Microsoft` - Filtrar por proveedor
- `?busqueda=office` - Búsqueda por nombre

**Asignaciones:**
- `?empleado_id=5` - Filtrar por empleado
- `?activo_id=1` - Filtrar por activo
- `?estado_entrega=excelente` - Filtrar por estado de entrega

**Usuarios:**
- `?rol=tecnico` - Filtrar por rol
- `?estado=activo` - Filtrar por estado

**Alertas:**
- `?leida=false` - Filtrar por leída/no leída
- `?prioridad=alta` - Filtrar por prioridad
- `?tipo_alerta=vencimiento_licencia` - Filtrar por tipo

---

## Roles y Permisos

### Roles Disponibles
- **administrador** - Acceso total
- **tecnico** - Puede crear/editar activos y licencias
- **empleado** - Acceso limitado solo lectura

### Matriz de Permisos

| Endpoint | Administrador | Empleado |
|----------|--------------|---------|
| Ver activos/licencias | ✅ | ✅ |
| Crear activos/licencias | ✅ | ✅ |
| Actualizar activos/licencias | ✅ | ✅ |
| Eliminar activos/licencias | ✅ | ❌ |
| Gestionar usuarios | ✅ | ❌ |
| Ver reportes | ✅ | ✅ |
| Gestionar alertas | ✅ | ✅ |

---

## Ejemplos de Respuestas

### Respuesta Exitosa
```json
{
    "success": true,
    "message": "Operación exitosa",
    "data": { ... }
}
```

### Respuesta con Paginación
```json
{
    "success": true,
    "data": [ ... ],
    "paginacion": {
        "paginaActual": 1,
        "porPagina": 20,
        "totalRegistros": 150,
        "totalPaginas": 8
    }
}
```

### Respuesta de Error
```json
{
    "success": false,
    "message": "Descripción del error"
}
```

---

## Solución de Problemas

### Error: "Cannot find module"
**Solución:** Ejecuta `npm install` en la carpeta del proyecto

### Error: "Token inválido" o 401 Unauthorized
**Solución:** Ejecuta el endpoint **Login** de nuevo para refrescar el token

### Error: "Connection refused"
**Solución:** Verifica que el servidor esté corriendo con `npm run dev`

### Error: "Base de datos no existe"
**Solución:** Crea la base de datos ejecutando el script SQL `init.sql`

### Error: 404 Not Found
**Solución:** Verifica que la URL base esté correcta en las variables de la colección

---

## Actualizar Variables Manualmente

Si el token no se guarda automáticamente:

1. Click derecho en la colección
2. **Edit** → **Variables**
3. En la fila `token`, pega el token JWT en la columna **Current Value**
4. Click **Save**

---

## Notas Importantes

1. **Ejecuta Login primero** - Necesitas el token para acceder a las rutas protegidas
2. **IDs dinámicos** - Reemplaza `:id` con IDs reales de tu base de datos
3. **Fechas en formato ISO** - Usa formato `YYYY-MM-DD` para fechas
4. **Validaciones** - Los campos requeridos varían por endpoint, revisa las descripciones

---

## ¡Listo para Probar!

Ahora puedes probar todos los endpoints del sistema de gestión de inventario y licencias de forma organizada y eficiente.
