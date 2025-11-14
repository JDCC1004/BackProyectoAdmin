// ============================================
// RUTAS DE GESTIÓN DE LICENCIAS
// Archivo: Routes/licencias.js
// Descripción: CRUD y control de licencias de software
// ============================================

import express from 'express';
import { getConnection } from '../Config/database.js';
import { verificarRol } from '../Middlewares/autentication.js';
import { validationResult, body } from 'express-validator';
import moment from 'moment';

const router = express.Router();

// ============================================
// VALIDADORES
// ============================================

const validarLicencia = [
    body('nombre_software').notEmpty().withMessage('Nombre del software requerido'),
    body('fecha_vencimiento').isISO8601().withMessage('Fecha de vencimiento inválida'),
    body('fecha_adquisicion').isISO8601().withMessage('Fecha de adquisición inválida')
];

/**
 * GET /api/licencias
 * Obtener todas las licencias con filtros y búsqueda avanzada
 */
router.get('/', async (req, res, next) => {
    try {
        const { estado, busqueda, proveedor, pagina = 1, limite = 20 } = req.query;
        const connection = await getConnection();

        // Construir query con filtros
        let query = 'SELECT * FROM licencias WHERE 1=1';
        let parametros = [];

        if (estado) {
            query += ' AND estado = ?';
            parametros.push(estado);
        }

        if (proveedor) {
            query += ' AND proveedor LIKE ?';
            parametros.push(`%${proveedor}%`);
        }

        if (busqueda) {
            query += ' AND nombre_software LIKE ?';
            parametros.push(`%${busqueda}%`);
        }

        // Ordenar por fecha de vencimiento (próximas primero)
        query += ' ORDER BY fecha_vencimiento ASC';

        // Paginación
        const offset = (pagina - 1) * limite;
        query += ' LIMIT ? OFFSET ?';
        parametros.push(parseInt(limite), offset);

        const [licencias] = await connection.query(query, parametros);

        // Obtener total
        let countQuery = 'SELECT COUNT(*) as total FROM licencias WHERE 1=1';
        let countParams = [];
        if (estado) { countQuery += ' AND estado = ?'; countParams.push(estado); }
        if (proveedor) { countQuery += ' AND proveedor LIKE ?'; countParams.push(`%${proveedor}%`); }
        if (busqueda) { countQuery += ' AND nombre_software LIKE ?'; countParams.push(`%${busqueda}%`); }

        const [countResult] = await connection.query(countQuery, countParams);
        const totalRegistros = countResult[0].total;

        connection.release();

        res.json({
            success: true,
            data: licencias,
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
 * POST /api/licencias
 * Crear una nueva licencia
 */
router.post('/', verificarRol(['administrador', 'empleado']), validarLicencia, async (req, res, next) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array() });
        }

        const { nombre_software, tipo_licencia, clave_licencia, proveedor, fecha_adquisicion, fecha_vencimiento, costo_anual, cantidad_licencias, notas, responsable_id, contacto_proveedor } = req.body;
        const connection = await getConnection();

        // Determinar estado basado en fecha de vencimiento
        const alertDays = parseInt(process.env.LICENSE_ALERT_DAYS || 30);
        const hoy = moment();
        const vencimiento = moment(fecha_vencimiento);
        const diasRestantes = vencimiento.diff(hoy, 'days');

        let estado = 'vigente';
        if (diasRestantes < 0) {
            estado = 'vencida';
        } else if (diasRestantes <= alertDays) {
            estado = 'proxima_a_vencer';
        }

        // Insertar licencia
        const [resultado] = await connection.query(
            `INSERT INTO licencias 
            (nombre_software, tipo_licencia, clave_licencia, proveedor, fecha_adquisicion, 
             fecha_vencimiento, costo_anual, cantidad_licencias, estado, notas, responsable_id, contacto_proveedor) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [nombre_software, tipo_licencia, clave_licencia, proveedor, fecha_adquisicion, 
             fecha_vencimiento, costo_anual, cantidad_licencias, estado, notas, responsable_id, contacto_proveedor]
        );

        // Si la licencia está próxima a vencer, crear alerta
        if (estado === 'proxima_a_vencer' || estado === 'vencida') {
            await connection.query(
                `INSERT INTO alertas (tipo_alerta, titulo, descripcion, prioridad, referencia_id, referencia_tipo) 
                 VALUES (?, ?, ?, ?, ?, ?)`,
                ['vencimiento_licencia', 
                 `Licencia próxima a vencer: ${nombre_software}`,
                 `La licencia vence el ${fecha_vencimiento}`,
                 estado === 'vencida' ? 'alta' : 'media',
                 resultado.insertId,
                 'licencia']
            );
        }

        // Registrar en bitácora
        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'licencias', resultado.insertId, 'INSERT', JSON.stringify(req.body), `Nueva licencia creada: ${nombre_software}`]
        );

        connection.release();

        res.status(201).json({
            success: true,
            message: 'Licencia creada exitosamente',
            licenciaId: resultado.insertId
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/licencias/:id
 * Obtener detalles de una licencia
 */
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        // Obtener licencia con información de asignaciones
        const [licencias] = await connection.query(
            'SELECT * FROM licencias WHERE id = ?',
            [id]
        );

        if (licencias.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Licencia no encontrada'
            });
        }

        // Obtener asignaciones de la licencia
        const [asignaciones] = await connection.query(
            `SELECT la.*, a.nombre as activo_nombre, e.nombre as empleado_nombre
             FROM licencias_asignadas la
             LEFT JOIN activos a ON la.activo_id = a.id
             LEFT JOIN empleados e ON la.empleado_id = e.id
             WHERE la.licencia_id = ? AND la.estado = 'activa'`,
            [id]
        );

        connection.release();

        res.json({
            success: true,
            data: {
                ...licencias[0],
                asignaciones: asignaciones
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/licencias/:id
 * Actualizar una licencia
 */
router.put('/:id', verificarRol(['administrador', 'empleado']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const { nombre_software, tipo_licencia, clave_licencia, proveedor, fecha_vencimiento, costo_anual, cantidad_licencias, notas, contacto_proveedor } = req.body;
        const connection = await getConnection();

        // Verificar que existe
        const [licencias] = await connection.query('SELECT * FROM licencias WHERE id = ?', [id]);
        if (licencias.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Licencia no encontrada'
            });
        }

        // Actualizar estado según fecha de vencimiento
        const alertDays = parseInt(process.env.LICENSE_ALERT_DAYS || 30);
        const hoy = moment();
        const vencimiento = moment(fecha_vencimiento);
        const diasRestantes = vencimiento.diff(hoy, 'days');

        let estado = 'vigente';
        if (diasRestantes < 0) {
            estado = 'vencida';
        } else if (diasRestantes <= alertDays) {
            estado = 'proxima_a_vencer';
        }

        // Actualizar
        await connection.query(
            `UPDATE licencias 
             SET nombre_software = ?, tipo_licencia = ?, clave_licencia = ?, proveedor = ?, 
                 fecha_vencimiento = ?, costo_anual = ?, cantidad_licencias = ?, estado = ?, notas = ?, contacto_proveedor = ?
             WHERE id = ?`,
            [nombre_software, tipo_licencia, clave_licencia, proveedor, fecha_vencimiento, costo_anual, cantidad_licencias, estado, notas, contacto_proveedor, id]
        );

        // Registrar en bitácora
        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_anterior, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'licencias', id, 'UPDATE', JSON.stringify(licencias[0]), JSON.stringify(req.body), `Licencia actualizada: ${nombre_software}`]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Licencia actualizada exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/licencias/:id
 * Eliminar una licencia
 */
router.delete('/:id', verificarRol(['administrador']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        // Verificar que existe
        const [licencias] = await connection.query('SELECT * FROM licencias WHERE id = ?', [id]);
        if (licencias.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Licencia no encontrada'
            });
        }

        // Eliminar
        await connection.query('DELETE FROM licencias WHERE id = ?', [id]);

        // Registrar en bitácora
        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_anterior, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'licencias', id, 'DELETE', JSON.stringify(licencias[0]), `Licencia eliminada: ${licencias[0].nombre_software}`]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Licencia eliminada exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

export default router;
