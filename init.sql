-- ============================================
-- SCRIPT DE CREACIÓN DE BASE DE DATOS
-- Sistema de Gestión de Inventario de Licencias y Hardware
-- ============================================

-- Crear base de datos
CREATE DATABASE IF NOT EXISTS asset_management_db;
USE asset_management_db;

-- ============================================
-- TABLA: usuarios
-- Descripción: Almacena información de usuarios del sistema
-- ============================================
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    contraseña VARCHAR(255) NOT NULL,
    rol ENUM('administrador', 'empleado') NOT NULL DEFAULT 'empleado',
    estado ENUM('activo', 'inactivo') NOT NULL DEFAULT 'activo',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_rol (rol)
);

-- ============================================
-- TABLA: departamentos
-- Descripción: Almacena los departamentos o áreas de la organización
-- ============================================
CREATE TABLE departamentos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    descripcion TEXT,
    responsable_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_nombre (nombre)
);

-- ============================================
-- TABLA: empleados
-- Descripción: Información de empleados de la organización
-- ============================================
CREATE TABLE empleados (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT UNIQUE NOT NULL,
    numero_identificacion VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    departamento_id INT NOT NULL,
    cargo VARCHAR(100),
    estado ENUM('activo', 'inactivo') NOT NULL DEFAULT 'activo',
    fecha_contratacion DATE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (departamento_id) REFERENCES departamentos(id) ON DELETE RESTRICT,
    INDEX idx_nombre (nombre),
    INDEX idx_departamento (departamento_id),
    INDEX idx_email (email)
);

-- ============================================
-- TABLA: categorias_activos
-- Descripción: Clasificación de tipos de activos
-- ============================================
CREATE TABLE categorias_activos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    descripcion TEXT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_nombre (nombre)
);

-- ============================================
-- TABLA: activos
-- Descripción: Registro de todos los activos tecnológicos de la empresa
-- ============================================
CREATE TABLE activos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo_activo VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    categoria_id INT NOT NULL,
    estado ENUM('disponible', 'asignado', 'en_mantenimiento', 'descartado') NOT NULL DEFAULT 'disponible',
    marca VARCHAR(100),
    modelo VARCHAR(100),
    numero_serie VARCHAR(100),
    fecha_adquisicion DATE,
    costo_adquisicion DECIMAL(12, 2),
    responsable_id INT,
    ubicacion VARCHAR(100),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (categoria_id) REFERENCES categorias_activos(id) ON DELETE RESTRICT,
    FOREIGN KEY (responsable_id) REFERENCES empleados(id) ON DELETE SET NULL,
    INDEX idx_codigo (codigo_activo),
    INDEX idx_estado (estado),
    INDEX idx_categoria (categoria_id),
    INDEX idx_responsable (responsable_id)
);

-- ============================================
-- TABLA: asignaciones
-- Descripción: Registro de asignaciones de activos a empleados
-- ============================================
CREATE TABLE asignaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    activo_id INT NOT NULL,
    empleado_id INT NOT NULL,
    fecha_entrega DATE NOT NULL,
    fecha_devolucion DATE,
    estado_entrega ENUM('excelente', 'bueno', 'regular', 'defectuoso') NOT NULL DEFAULT 'excelente',
    notas TEXT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (activo_id) REFERENCES activos(id) ON DELETE RESTRICT,
    FOREIGN KEY (empleado_id) REFERENCES empleados(id) ON DELETE RESTRICT,
    INDEX idx_activo (activo_id),
    INDEX idx_empleado (empleado_id),
    INDEX idx_fecha_entrega (fecha_entrega),
    INDEX idx_fecha_devolucion (fecha_devolucion)
);

-- ============================================
-- TABLA: licencias
-- Descripción: Control y seguimiento de licencias de software
-- ============================================
CREATE TABLE licencias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre_software VARCHAR(100) NOT NULL,
    tipo_licencia VARCHAR(100),
    clave_licencia VARCHAR(255),
    proveedor VARCHAR(100),
    fecha_adquisicion DATE NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    costo_anual DECIMAL(12, 2),
    cantidad_licencias INT DEFAULT 1,
    estado ENUM('vigente', 'proxima_a_vencer', 'vencida') NOT NULL DEFAULT 'vigente',
    notas TEXT,
    responsable_id INT,
    contacto_proveedor VARCHAR(100),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_nombre_software (nombre_software),
    INDEX idx_estado (estado),
    INDEX idx_fecha_vencimiento (fecha_vencimiento)
);

-- ============================================
-- TABLA: licencias_asignadas
-- Descripción: Relación entre licencias y empleados/activos
-- ============================================
CREATE TABLE licencias_asignadas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    licencia_id INT NOT NULL,
    activo_id INT,
    empleado_id INT,
    fecha_asignacion DATE NOT NULL,
    fecha_desasignacion DATE,
    estado ENUM('activa', 'inactiva') NOT NULL DEFAULT 'activa',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (licencia_id) REFERENCES licencias(id) ON DELETE RESTRICT,
    FOREIGN KEY (activo_id) REFERENCES activos(id) ON DELETE SET NULL,
    FOREIGN KEY (empleado_id) REFERENCES empleados(id) ON DELETE SET NULL,
    INDEX idx_licencia (licencia_id),
    INDEX idx_activo (activo_id),
    INDEX idx_empleado (empleado_id)
);

-- ============================================
-- TABLA: alertas
-- Descripción: Registro de alertas generadas por el sistema
-- ============================================
CREATE TABLE alertas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tipo_alerta ENUM('vencimiento_licencia', 'mantenimiento', 'cambio_responsable', 'activo_descartado', 'activo_devuelto') NOT NULL,
    titulo VARCHAR(200) NOT NULL,
    descripcion TEXT,
    prioridad ENUM('alta', 'media', 'baja') NOT NULL DEFAULT 'media',
    referencia_id INT,
    referencia_tipo VARCHAR(50),
    leida BOOLEAN DEFAULT FALSE,
    fecha_leida DATETIME,
    usuario_id INT,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    INDEX idx_leida (leida),
    INDEX idx_tipo (tipo_alerta),
    INDEX idx_prioridad (prioridad),
    INDEX idx_usuario (usuario_id)
);

-- ============================================
-- TABLA: bitacora_cambios
-- Descripción: Registro de auditoría de cambios en el sistema
-- ============================================
CREATE TABLE bitacora_cambios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    tabla_afectada VARCHAR(50) NOT NULL,
    id_registro INT NOT NULL,
    tipo_operacion ENUM('INSERT', 'UPDATE', 'DELETE') NOT NULL,
    valor_anterior JSON,
    valor_nuevo JSON,
    descripcion TEXT,
    ip_usuario VARCHAR(45),
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT,
    INDEX idx_usuario (usuario_id),
    INDEX idx_tabla (tabla_afectada),
    INDEX idx_fecha (fecha_creacion)
);

-- ============================================
-- Inserciones de datos iniciales
-- ============================================

-- Insertar categorías de activos
INSERT INTO categorias_activos (nombre, descripcion) VALUES
('Computadoras de Escritorio', 'Equipos de computadora para uso en oficina'),
('Portátiles', 'Equipos laptop para trabajos remotos y de campo'),
('Servidores', 'Servidores para hosting y almacenamiento'),
('Periféricos', 'Ratones, teclados, monitores, impresoras'),
('Licencias de Software', 'Licencias de software empresarial'),
('Dispositivos Móviles', 'Smartphones y tablets'),
('Networking', 'Routers, switches y equipos de red');

-- Insertar departamentos
INSERT INTO departamentos (nombre, descripcion) VALUES
('Administración', 'Departamento de administración general'),
('Desarrollo', 'Departamento de desarrollo de software'),
('Infraestructura', 'Departamento de infraestructura y redes'),
('Finanzas', 'Departamento de finanzas');