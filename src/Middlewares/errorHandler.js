// ============================================
// MIDDLEWARE DE MANEJO DE ERRORES
// Archivo: middlewares/errorHandler.js
// Descripción: Capturar y gestionar errores de forma centralizada
// ============================================

/**
 * Middleware centralizador de errores
 * Captura todos los errores y los devuelve en formato estándar
 */
const errorHandler = (error, req, res, next) => {
    // Definir estado HTTP por defecto
    const statusCode = error.statusCode || 500;
    
    // Definir mensaje por defecto
    const message = error.message || 'Error interno del servidor';

    // Log del error para debugging
    console.error(`[${new Date().toISOString()}] Error ${statusCode}: ${message}`);
    console.error(error);

    // Responder con formato estándar
    res.status(statusCode).json({
        success: false,
        message: message,
        error: process.env.NODE_ENV === 'development' ? error : undefined,
        timestamp: new Date().toISOString()
    });
};

/**
 * Clase personalizada para errores de aplicación
 * Permite pasar statusCode y mensaje personalizado
 */
class AppError extends Error {
    constructor(message, statusCode = 500) {
        super(message);
        this.statusCode = statusCode;
        Error.captureStackTrace(this, this.constructor);
    }
}

export { errorHandler, AppError };