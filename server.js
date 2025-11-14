// ============================================
// ARCHIVO PRINCIPAL - SERVIDOR EXPRESS
// Archivo: server.js
// Descripción: Configuración principal del servidor y rutas
// ============================================

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from 'dotenv';

// Importar rutas
import authRoutes from './src/Routes/auth.js';
import usuariosRoutes from './src/Routes/usuarios.js';
import activosRoutes from './src/Routes/activos.js';
import licenciasRoutes from './src/Routes/licencias.js';
import asignacionesRoutes from './src/Routes/asignaciones.js';
import reportesRoutes from './src/Routes/reportes.js';
import alertasRoutes from './src/Routes/alertas.js';
import categoriasRoutes from './src/Routes/categorias.js';
import dashBoardRoutes from './src/Routes/dashboard.js';

// Importar middlewares
import { errorHandler } from './src/Middlewares/errorHandler.js';
import { verifyToken } from './src/Middlewares/autentication.js';

// Cargar variables de entorno
config();

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================
// MIDDLEWARES GLOBALES DE SEGURIDAD Y FUNCIONALIDAD
// ============================================

// Helmet: Protege la app configurando headers HTTP
app.use(helmet());

// CORS: Permitir solicitudes desde orígenes específicos
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    credentials: true
}));

// Morgan: Logger de solicitudes HTTP
app.use(morgan('combined'));

// Body parser: Parsear JSON y datos de formularios
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// RUTAS PÚBLICAS (Sin autenticación)
// ============================================

// Ruta de prueba
app.get('/api/health', (req, res) => {
    res.json({
        message: 'Servidor de Gestión de Activos activo',
        timestamp: new Date(),
        status: 'OK'
    });
});

// Rutas de autenticación
app.use('/api/auth', authRoutes);

// ============================================
// RUTAS PROTEGIDAS (Requieren autenticación)
// ============================================

// Aplicar middleware de verificación de token a todas las rutas protegidas
app.use('/api/usuarios', verifyToken, usuariosRoutes);
app.use('/api/activos', verifyToken, activosRoutes);
app.use('/api/licencias', verifyToken, licenciasRoutes);
app.use('/api/asignaciones', verifyToken, asignacionesRoutes);
app.use('/api/reportes', verifyToken, reportesRoutes);
app.use('/api/alertas', verifyToken, alertasRoutes);
app.use('/api/categorias', verifyToken, categoriasRoutes);
app.use('/api/dashboard', verifyToken, dashBoardRoutes);

// ============================================
// MANEJO DE RUTAS NO ENCONTRADAS
// ============================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Ruta no encontrada',
        path: req.originalUrl
    });
});

// ============================================
// MANEJO DE ERRORES GLOBAL
// ============================================

app.use(errorHandler);

// ============================================
// INICIAR SERVIDOR
// ============================================

app.listen(PORT, () => {
    console.log(`Servidor de Gestión de Activos iniciado en puerto ${PORT}`);
    console.log(`Ambiente: ${process.env.NODE_ENV}`);
});

// Manejo de errores no capturados
process.on('unhandledRejection', (error) => {
    console.error('Error no manejado:', error);
});

process.on('uncaughtException', (error) => {
    console.error('Excepción no capturada:', error);
    process.exit(1);
});

export default app;