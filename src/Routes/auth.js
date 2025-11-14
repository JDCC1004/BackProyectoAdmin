// ============================================
// RUTAS DE AUTENTICACIÓN
// Archivo: Routes/auth.js
// Descripción: Endpoints para login, registro y gestión de sesiones
// ============================================

import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getConnection } from '../Config/database.js';
import { AppError } from '../Middlewares/errorHandler.js';
import { validationResult, body } from 'express-validator';
import { verifyToken, verificarRol } from '../Middlewares/autentication.js';

const router = express.Router();

// ============================================
// VALIDADORES
// ============================================

// Validador para login
const validarLogin = [
    body('email').isEmail().withMessage('Email inválido'),
    body('contraseña').notEmpty().withMessage('Contraseña requerida')
];

// Validador para registro
const validarRegistro = [
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('email').isEmail().withMessage('Email inválido'),
    body('contraseña').isLength({ min: 6 }).withMessage('Contraseña debe tener mínimo 6 caracteres'),
    body('rol').isIn(['administrador', 'tecnico', 'empleado']).withMessage('Rol inválido')
];

/**
 * POST /api/auth/login
 * Autenticar un usuario y retornar JWT token
 * @param {string} email - Email del usuario
 * @param {string} contraseña - Contraseña del usuario
 */
router.post('/login', validarLogin, async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array() });
        }

        const { email, contraseña } = req.body;
        const connection = await getConnection();

        const [usuarios] = await connection.query(
            'SELECT id, nombre, email, contraseña, rol, estado FROM usuarios WHERE email = ?',
            [email]
        );

        connection.release();

        if (usuarios.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Email o contraseña incorrecta'
            });
        }

        const usuario = usuarios[0];

        if (usuario.estado === 'inactivo') {
            return res.status(403).json({
                success: false,
                message: 'Usuario inactivo'
            });
        }

        const contraseñaValida = await bcrypt.compare(contraseña, usuario.contraseña);

        if (!contraseñaValida) {
            return res.status(401).json({
                success: false,
                message: 'Email o contraseña incorrecta'
            });
        }

        const token = jwt.sign(
            {
                id: usuario.id,
                email: usuario.email,
                nombre: usuario.nombre,
                rol: usuario.rol
            },
            process.env.JWT_SECRET,
            { expiresIn: `${process.env.JWT_EXPIRE || 24}h` }
        );

        res.json({
            success: true,
            message: 'Login exitoso',
            token: token,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                email: usuario.email,
                rol: usuario.rol
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/auth/registro
 * Registrar un nuevo usuario en el sistema
 * SEGURIDAD: Solo administradores pueden crear otros administradores
 */
router.post('/registro', verifyToken, validarRegistro, async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array() });
        }

        const {
            nombre,
            apellido,
            email,
            contraseña,
            rol,
            numero_identificacion,
            departamento_id,
            cargo,
            fecha_contratacion
        } = req.body;

        // VALIDACIÓN DE SEGURIDAD: Solo admin puede crear administradores o técnicos
        if ((rol === 'administrador') && req.usuario.rol !== 'administrador') {
            return res.status(403).json({
                success: false,
                message: 'No tienes permisos para crear usuarios con rol administrador o técnico. Solo administradores pueden hacerlo.'
            });
        }

        const connection = await getConnection();

        // Verificar si el email ya existe
        const [usuariosExistentes] = await connection.query(
            'SELECT id FROM usuarios WHERE email = ?',
            [email]
        );

        if (usuariosExistentes.length > 0) {
            connection.release();
            return res.status(400).json({
                success: false,
                message: 'El email ya está registrado'
            });
        }

        // Si es empleado, verificar que el departamento existe
        if (rol === 'empleado') {
            const [departamentos] = await connection.query(
                'SELECT id FROM departamentos WHERE id = ?',
                [departamento_id]
            );

            if (departamentos.length === 0) {
                connection.release();
                return res.status(404).json({
                    success: false,
                    message: 'Departamento no encontrado'
                });
            }

            // Verificar número de identificación único
            const [identificacionExistente] = await connection.query(
                'SELECT id FROM empleados WHERE numero_identificacion = ?',
                [numero_identificacion]
            );

            if (identificacionExistente.length > 0) {
                connection.release();
                return res.status(400).json({
                    success: false,
                    message: 'Número de identificación ya existe'
                });
            }
        }

        // Hashear contraseña
        const contraseñaHasheada = await bcrypt.hash(contraseña, 10);

        // Insertar nuevo usuario
        const [resultado] = await connection.query(
            'INSERT INTO usuarios (nombre, email, contraseña, rol) VALUES (?, ?, ?, ?)',
            [nombre, email, contraseñaHasheada, rol]
        );

        const usuarioId = resultado.insertId;

        // Si el rol es "empleado", crear en tabla empleados con todos los datos
        if (rol === 'empleado') {
            await connection.query(
                `INSERT INTO empleados 
                    (usuario_id, numero_identificacion, nombre, apellido, email, departamento_id, cargo, fecha_contratacion) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [usuarioId, numero_identificacion, nombre, apellido, email, departamento_id, cargo || 'Sin asignar', fecha_contratacion]
            );
        }

        connection.release();

        res.status(201).json({
            success: true,
            message: 'Usuario registrado exitosamente',
            usuarioId: resultado.insertId
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/auth/perfil
 * Obtener información del usuario autenticado
 */
router.get('/perfil', verifyToken, async (req, res, next) => {
    try {
        res.json({
            success: true,
            usuario: req.usuario
        });
    } catch (error) {
        next(error);
    }
});

export default router;
