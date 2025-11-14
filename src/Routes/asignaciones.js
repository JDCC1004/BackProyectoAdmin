// ============================================
// RUTAS DE ASIGNACIONES DE ACTIVOS
// Archivo: Routes/asignaciones.js
// Descripción: Gestión de asignación de activos a empleados
// ============================================

import express from 'express';
import { getConnection } from '../Config/database.js';
import { verificarRol } from '../Middlewares/autentication.js';
import { validationResult, body } from 'express-validator';

const router = express.Router();

// ============================================
// VALIDADORES
// ============================================

const validarAsignacion = [
    body('activo_id').isInt().withMessage('ID de activo inválido'),
    body('empleado_id').isInt().withMessage('ID de empleado inválido'),
    body('fecha_entrega').isISO8601().withMessage('Fecha de entrega inválida')
];

/**
 * GET /api/asignaciones
 * Obtener todas las asignaciones de activos
 */
router.get('/', async (req, res, next) => {
    try {
        const { empleado_id, activo_id, estado_entrega, pagina = 1, limite = 20 } = req.query;
        const connection = await getConnection();

        let query = `SELECT a.*, 
                            ac.nombre as activo_nombre, ac.codigo_activo,
                            e.nombre as empleado_nombre, e.email
                     FROM asignaciones a
                     LEFT JOIN activos ac ON a.activo_id = ac.id
                     LEFT JOIN empleados e ON a.empleado_id = e.id
                     WHERE 1=1`;
        let parametros = [];

        if (empleado_id) {
            query += ' AND a.empleado_id = ?';
            parametros.push(empleado_id);
        }

        if (activo_id) {
            query += ' AND a.activo_id = ?';
            parametros.push(activo_id);
        }

        if (estado_entrega) {
            query += ' AND a.estado_entrega = ?';
            parametros.push(estado_entrega);
        }

        query += ' ORDER BY a.fecha_entrega DESC';

        const offset = (pagina - 1) * limite;
        query += ' LIMIT ? OFFSET ?';
        parametros.push(parseInt(limite), offset);

        const [asignaciones] = await connection.query(query, parametros);

        let countQuery = `SELECT COUNT(*) as total FROM asignaciones WHERE 1=1`;
        let countParams = [];
        if (empleado_id) { countQuery += ' AND empleado_id = ?'; countParams.push(empleado_id); }
        if (activo_id) { countQuery += ' AND activo_id = ?'; countParams.push(activo_id); }
        if (estado_entrega) { countQuery += ' AND estado_entrega = ?'; countParams.push(estado_entrega); }

        const [countResult] = await connection.query(countQuery, countParams);
        const totalRegistros = countResult[0].total;

        connection.release();

        res.json({
            success: true,
            data: asignaciones,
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
 * POST /api/asignaciones
 * Crear una nueva asignación de activo
 */
router.post('/', verificarRol(['administrador', 'empleado']), validarAsignacion, async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array() });
        }

        const { activo_id, empleado_id, fecha_entrega, estado_entrega, notas } = req.body;
        const connection = await getConnection();

        const [activos] = await connection.query(
            'SELECT id, estado, codigo_activo, nombre FROM activos WHERE id = ?',
            [activo_id]
        );

        if (activos.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Activo no encontrado'
            });
        }

        const [empleados] = await connection.query(
            'SELECT id, nombre FROM empleados WHERE id = ?',
            [empleado_id]
        );

        if (empleados.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Empleado no encontrado'
            });
        }

        const [resultado] = await connection.query(
            `INSERT INTO asignaciones (activo_id, empleado_id, fecha_entrega, estado_entrega, notas)
             VALUES (?, ?, ?, ?, ?)`,
            [activo_id, empleado_id, fecha_entrega, estado_entrega || 'excelente', notas]
        );

        await connection.query(
            'UPDATE activos SET estado = ?, responsable_id = ? WHERE id = ?',
            ['asignado', empleado_id, activo_id]
        );

        await connection.query(
            `INSERT INTO alertas (tipo_alerta, titulo, descripcion, prioridad, referencia_id, referencia_tipo)
             VALUES (?, ?, ?, ?, ?, ?)`,
            ['cambio_responsable',
                `Activo asignado a ${empleados[0].nombre}`,
                `El activo ${activos[0].nombre} ha sido asignado a ${empleados[0].nombre}`,
                'media',
                resultado.insertId,
                'asignacion']
        );

        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'asignaciones', resultado.insertId, 'INSERT', JSON.stringify(req.body),
            `Asignación creada: ${activos[0].nombre} a ${empleados[0].nombre}`]
        );

        connection.release();

        res.status(201).json({
            success: true,
            message: 'Activo asignado exitosamente',
            asignacionId: resultado.insertId
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/asignaciones/:id
 * Obtener detalles de una asignación
 */
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        const [asignaciones] = await connection.query(
            `SELECT a.*, 
                    ac.nombre as activo_nombre, ac.codigo_activo,
                    e.nombre as empleado_nombre, e.email, e.cargo
             FROM asignaciones a
             LEFT JOIN activos ac ON a.activo_id = ac.id
             LEFT JOIN empleados e ON a.empleado_id = e.id
             WHERE a.id = ?`,
            [id]
        );

        connection.release();

        if (asignaciones.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Asignación no encontrada'
            });
        }

        res.json({
            success: true,
            data: asignaciones[0]
        });

    } catch (error) {
        next(error);
    }
});

// ============================================
// GET /api/asignaciones/usuario/:id
// Obtener todas las asignaciones hechas a un empleado
// ============================================

router.get('/usuario/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        const [asignaciones] = await connection.query(
            `SELECT a.id,
                    a.activo_id,
                    a.empleado_id,
                    a.fecha_entrega,
                    a.fecha_devolucion,
                    a.estado_entrega,
                    ac.nombre AS activo_nombre,
                    ac.codigo_activo
             FROM asignaciones a
             LEFT JOIN activos ac ON a.activo_id = ac.id
             WHERE a.empleado_id = ?
             ORDER BY a.fecha_entrega DESC`,
            [id]
        );

        connection.release();

        res.json({
            success: true,
            data: asignaciones
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/asignaciones/:id
 * Actualizar una asignación
 */
router.put('/:id', verificarRol(['administrador', 'empleado']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const { fecha_devolucion, estado_entrega, notas } = req.body;
        const connection = await getConnection();

        const [asignaciones] = await connection.query('SELECT * FROM asignaciones WHERE id = ?', [id]);
        if (asignaciones.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Asignación no encontrada'
            });
        }

        await connection.query(
            `UPDATE asignaciones 
             SET fecha_devolucion = ?, estado_entrega = ?, notas = ?
             WHERE id = ?`,
            [fecha_devolucion, estado_entrega, notas, id]
        );

        if (fecha_devolucion) {
            await connection.query(
                'UPDATE activos SET estado = ?, responsable_id = NULL WHERE id = ?',
                ['disponible', asignaciones[0].activo_id]
            );

            await connection.query(
                `INSERT INTO alertas (tipo_alerta, titulo, descripcion, prioridad, referencia_id, referencia_tipo)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                ['activo_devuelto',
                    'Activo devuelto',
                    `Un activo ha sido devuelto en fecha ${fecha_devolucion}`,
                    'baja',
                    id,
                    'asignacion']
            );
        }

        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_anterior, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'asignaciones', id, 'UPDATE', JSON.stringify(asignaciones[0]), JSON.stringify(req.body), 'Asignación actualizada']
        );

        connection.release();

        res.json({
            success: true,
            message: 'Asignación actualizada exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

router.post('/asignar-activo', async (req, res, next) => {
    try {
        const { activo_id, empleado_id, fecha_entrega, estado_entrega } = req.body;

        if (!activo_id || !empleado_id) {
            return res.status(400).json({
                success: false,
                message: "activo_id y empleado_id son obligatorios"
            });
        }

        const connection = await getConnection();

        const [result] = await connection.query(
            `INSERT INTO asignaciones (activo_id, empleado_id, fecha_entrega, estado_entrega)
             VALUES (?, ?, ?, ?)`,
            [activo_id, empleado_id, fecha_entrega, estado_entrega || null]
        );

        connection.release();

        res.json({
            success: true,
            message: "Activo asignado correctamente",
            asignacion_id: result.insertId
        });

    } catch (error) {
        next(error);
    }
});


export default router;
