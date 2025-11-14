// ============================================
// RUTAS DE GESTIÓN DE USUARIOS
// Archivo: Routes/usuarios.js
// Descripción: CRUD de usuarios del sistema
// ============================================

import express from 'express';
import bcrypt from 'bcryptjs';
import { getConnection } from '../Config/database.js';
import { verificarRol } from '../Middlewares/autentication.js';
import { validationResult, body } from 'express-validator';

const router = express.Router();

/**
 * GET /api/usuarios
 * Obtener lista de todos los usuarios
 * Solo para administrador
 */
router.get('/', verificarRol(['administrador']), async (req, res, next) => {
    try {
        const { rol, estado, pagina = 1, limite = 20 } = req.query;
        const connection = await getConnection();

        let query = 'SELECT id, nombre, email, rol, estado, fecha_creacion FROM usuarios WHERE 1=1';
        let parametros = [];

        if (rol) {
            query += ' AND rol = ?';
            parametros.push(rol);
        }

        if (estado) {
            query += ' AND estado = ?';
            parametros.push(estado);
        }

        query += ' ORDER BY fecha_creacion DESC';

        const offset = (pagina - 1) * limite;
        query += ' LIMIT ? OFFSET ?';
        parametros.push(parseInt(limite), offset);

        const [usuarios] = await connection.query(query, parametros);

        let countQuery = 'SELECT COUNT(*) as total FROM usuarios WHERE 1=1';
        let countParams = [];
        if (rol) { countQuery += ' AND rol = ?'; countParams.push(rol); }
        if (estado) { countQuery += ' AND estado = ?'; countParams.push(estado); }

        const [countResult] = await connection.query(countQuery, countParams);
        const totalRegistros = countResult[0].total;

        connection.release();

        res.json({
            success: true,
            data: usuarios,
            paginacion: {
                paginaActual: parseInt(pagina),
                porPagina: parseInt(limite),
                totalRegistros,
                totalPaginas: Math.ceil(totalRegistros / limite)
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/usuarios/:id
 * Obtener detalles de un usuario específico
 */
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        if (req.usuario.id !== parseInt(id) && req.usuario.rol !== 'administrador') {
            connection.release();
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para ver este usuario'
            });
        }

        const [usuarios] = await connection.query(
            'SELECT id, nombre, email, rol, estado, fecha_creacion FROM usuarios WHERE id = ?',
            [id]
        );

        connection.release();

        if (usuarios.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        res.json({
            success: true,
            data: usuarios[0]
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/usuarios/:id
 * Actualizar información de un usuario
 */
router.put('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const { nombre, email } = req.body;
        const connection = await getConnection();

        if (req.usuario.id !== parseInt(id) && req.usuario.rol !== 'administrador') {
            connection.release();
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para actualizar este usuario'
            });
        }

        const [usuariosExistentes] = await connection.query(
            'SELECT * FROM usuarios WHERE id = ?',
            [id]
        );

        if (usuariosExistentes.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        if (email && email !== usuariosExistentes[0].email) {
            const [emailExistente] = await connection.query(
                'SELECT id FROM usuarios WHERE email = ?',
                [email]
            );
            if (emailExistente.length > 0) {
                connection.release();
                return res.status(400).json({
                    success: false,
                    message: 'El email ya está en uso'
                });
            }
        }

        await connection.query(
            'UPDATE usuarios SET nombre = ?, email = ? WHERE id = ?',
            [nombre, email, id]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Usuario actualizado exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/usuarios/:id/rol
 * Cambiar el rol de un usuario (solo administrador)
 */
router.put('/:id/rol', verificarRol(['administrador']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const { rol } = req.body;
        const connection = await getConnection();

        const rolesValidos = ['administrador', 'empleado'];
        if (!rolesValidos.includes(rol)) {
            connection.release();
            return res.status(400).json({
                success: false,
                message: 'Rol inválido',
                rolesValidos: rolesValidos
            });
        }

        const [usuarios] = await connection.query(
            'SELECT * FROM usuarios WHERE id = ?',
            [id]
        );

        if (usuarios.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        await connection.query(
            'UPDATE usuarios SET rol = ? WHERE id = ?',
            [rol, id]
        );

        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_anterior, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'usuarios', id, 'UPDATE', JSON.stringify({ rol: usuarios[0].rol }), JSON.stringify({ rol: rol }), `Rol de usuario actualizado a: ${rol}`]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Rol actualizado exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/usuarios/:id/estado
 * Cambiar estado del usuario (activo/inactivo)
 */
router.put('/:id/estado', verificarRol(['administrador']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const { estado } = req.body;
        const connection = await getConnection();

        if (!['activo', 'inactivo'].includes(estado)) {
            connection.release();
            return res.status(400).json({
                success: false,
                message: 'Estado inválido. Debe ser: activo o inactivo'
            });
        }

        const [usuarios] = await connection.query(
            'SELECT * FROM usuarios WHERE id = ?',
            [id]
        );

        if (usuarios.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        await connection.query(
            'UPDATE usuarios SET estado = ? WHERE id = ?',
            [estado, id]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Estado actualizado exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/usuarios/:id/cambiar-contraseña
 * Cambiar contraseña de un usuario
 */
router.post('/:id/cambiar-contrasenia', 
    body('contraseña_actual').notEmpty().withMessage('Contraseña actual requerida'),
    body('contraseña_nueva').isLength({ min: 6 }).withMessage('Nueva contraseña debe tener mínimo 6 caracteres'),
    async (req, res, next) => {
    try {
        const { id } = req.params;
        const { contraseña_actual, contraseña_nueva } = req.body;
        const connection = await getConnection();

        if (req.usuario.id !== parseInt(id) && req.usuario.rol !== 'administrador') {
            connection.release();
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para cambiar la contraseña de este usuario'
            });
        }

        const [usuarios] = await connection.query(
            'SELECT * FROM usuarios WHERE id = ?',
            [id]
        );

        if (usuarios.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Usuario no encontrado'
            });
        }

        if (req.usuario.rol !== 'administrador') {
            const contraseñaValida = await bcrypt.compare(contraseña_actual, usuarios[0].contraseña);
            if (!contraseñaValida) {
                connection.release();
                return res.status(401).json({
                    success: false,
                    message: 'Contraseña actual incorrecta'
                });
            }
        }

        const contraseñaHasheada = await bcrypt.hash(contraseña_nueva, 10);

        await connection.query(
            'UPDATE usuarios SET contraseña = ? WHERE id = ?',
            [contraseñaHasheada, id]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Contraseña actualizada exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

export default router;
