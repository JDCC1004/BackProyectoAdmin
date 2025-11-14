// ============================================
// MIDDLEWARE DE AUTENTICACIÓN Y AUTORIZACIÓN
// Archivo: middlewares/auth.js
// Descripción: Validar JWT y verificar permisos de usuario
// ============================================

import jwt from 'jsonwebtoken';

/**
 * Middleware para verificar si el usuario tiene un token JWT válido
 * @param {Object} req - Objeto de solicitud
 * @param {Object} res - Objeto de respuesta
 * @param {Function} next - Función para pasar al siguiente middleware
 */
const verifyToken = (req, res, next) => {
    try {
        // Obtener el token del header Authorization
        const token = req.headers.authorization?.split(' ')[1];
        
        // Si no existe token, rechazar acceso
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Token no proporcionado. Acceso denegado.'
            });
        }

        // Verificar y decodificar el token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // Adjuntar datos del usuario decodificado al request
        req.usuario = decoded;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Token inválido o expirado.',
            error: error.message
        });
    }
};

/**
 * Middleware para verificar si el usuario tiene un rol específico
 * @param {Array<string>} rolesPermitidos - Array de roles permitidos
 * @returns {Function} - Middleware de Express
 */
const verificarRol = (rolesPermitidos) => {
    return (req, res, next) => {
        try {
            // Verificar si el usuario está autenticado
            if (!req.usuario) {
                return res.status(401).json({
                    success: false,
                    message: 'Usuario no autenticado'
                });
            }

            // Verificar si el rol del usuario está en los roles permitidos
            if (!rolesPermitidos.includes(req.usuario.rol)) {
                return res.status(403).json({
                    success: false,
                    message: 'No tienes permisos para acceder a este recurso',
                    rol_requerido: rolesPermitidos,
                    rol_usuario: req.usuario.rol
                });
            }

            next();

        } catch (error) {
            return res.status(500).json({
                success: false,
                message: 'Error al verificar rol',
                error: error.message
            });
        }
    };
};

export { verifyToken, verificarRol };