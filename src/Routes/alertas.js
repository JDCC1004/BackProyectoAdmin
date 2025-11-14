// ============================================
// RUTAS DE ALERTAS Y NOTIFICACIONES
// Archivo: Routes/alertas.js
// Descripción: Gestión de alertas del sistema
// ============================================

import express from 'express';
import { getConnection } from '../Config/database.js';
import { verificarRol } from '../Middlewares/autentication.js';

const router = express.Router();

/**
 * GET /api/alertas
 * Obtener alertas pendientes del usuario
 */
router.get('/', async (req, res, next) => {
    try {
        const { leida, tipo_alerta, prioridad, pagina = 1, limite = 20 } = req.query;
        const connection = await getConnection();

        let query = 'SELECT * FROM alertas WHERE 1=1';
        let parametros = [];

        if (leida !== undefined) {
            query += ' AND leida = ?';
            parametros.push(leida === 'true');
        }

        if (tipo_alerta) {
            query += ' AND tipo_alerta = ?';
            parametros.push(tipo_alerta);
        }

        if (prioridad) {
            query += ' AND prioridad = ?';
            parametros.push(prioridad);
        }

        query += ' ORDER BY FIELD(prioridad, "alta", "media", "baja"), fecha_creacion DESC';

        const offset = (pagina - 1) * limite;
        query += ' LIMIT ? OFFSET ?';
        parametros.push(parseInt(limite), offset);

        const [alertas] = await connection.query(query, parametros);

        let countQuery = 'SELECT COUNT(*) as total FROM alertas WHERE 1=1';
        let countParams = [];
        if (leida !== undefined) { countQuery += ' AND leida = ?'; countParams.push(leida === 'true'); }
        if (tipo_alerta) { countQuery += ' AND tipo_alerta = ?'; countParams.push(tipo_alerta); }
        if (prioridad) { countQuery += ' AND prioridad = ?'; countParams.push(prioridad); }

        const [countResult] = await connection.query(countQuery, countParams);
        const totalRegistros = countResult[0].total;

        connection.release();

        res.json({
            success: true,
            data: alertas,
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
 * GET /api/alertas/pendientes
 * Obtener alertas no leídas
 */
router.get('/pendientes', async (req, res, next) => {
    try {
        const connection = await getConnection();

        const [alertas] = await connection.query(
            `SELECT * FROM alertas 
             WHERE leida = FALSE
             ORDER BY FIELD(prioridad, "alta", "media", "baja"), fecha_creacion DESC`
        );

        const [resumen] = await connection.query(
            `SELECT tipo_alerta, COUNT(*) as cantidad, prioridad
             FROM alertas
             WHERE leida = FALSE
             GROUP BY tipo_alerta, prioridad`
        );

        connection.release();

        res.json({
            success: true,
            alertas: alertas,
            resumen: resumen,
            totalAlertas: alertas.length
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/alertas/:id
 * Obtener detalles de una alerta
 */
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        const [alertas] = await connection.query(
            'SELECT * FROM alertas WHERE id = ?',
            [id]
        );

        connection.release();

        if (alertas.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Alerta no encontrada'
            });
        }

        res.json({
            success: true,
            data: alertas[0]
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PATCH /api/alertas/:id/marcar-leida
 * Marcar una alerta como leída
 */
router.patch('/:id/marcar-leida', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        const [resultado] = await connection.query(
            `UPDATE alertas 
             SET leida = TRUE, fecha_leida = NOW()
             WHERE id = ? AND leida = FALSE`,
            [id]
        );

        connection.release();

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Alerta no encontrada o ya estaba leída'
            });
        }

        res.json({
            success: true,
            message: 'Alerta marcada como leída'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PATCH /api/alertas/marcar-todas-leidas
 * Marcar todas las alertas como leídas
 */
router.patch('/marcar-todas/leidas', async (req, res, next) => {
    try {
        const connection = await getConnection();

        const [resultado] = await connection.query(
            `UPDATE alertas 
             SET leida = TRUE, fecha_leida = NOW()
             WHERE leida = FALSE`
        );

        connection.release();

        res.json({
            success: true,
            message: `${resultado.affectedRows} alertas marcadas como leídas`
        });

    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/alertas/:id
 * Eliminar una alerta
 */
router.delete('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        const [resultado] = await connection.query(
            'DELETE FROM alertas WHERE id = ?',
            [id]
        );

        connection.release();

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Alerta no encontrada'
            });
        }

        res.json({
            success: true,
            message: 'Alerta eliminada'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/alertas/generar-alertas-licencias
 * Generar alertas automáticas para licencias próximas a vencer
 */
router.post('/generar-alertas-licencias', verificarRol(['administrador']), async (req, res, next) => {
    try {
        const connection = await getConnection();
        const alertDays = parseInt(process.env.LICENSE_ALERT_DAYS || 30);

        const [licencias] = await connection.query(
            `SELECT * FROM licencias 
             WHERE estado IN ('vigente', 'proxima_a_vencer')
             AND DATEDIFF(fecha_vencimiento, CURDATE()) <= ?
             AND DATEDIFF(fecha_vencimiento, CURDATE()) > 0`,
            [alertDays]
        );

        let alertasCreadas = 0;
        for (const licencia of licencias) {
            await connection.query(
                `INSERT INTO alertas (tipo_alerta, titulo, descripcion, prioridad, referencia_id, referencia_tipo)
                 VALUES (?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE fecha_creacion = NOW()`,
                ['vencimiento_licencia',
                    `Licencia próxima a vencer: ${licencia.nombre_software}`,
                    `La licencia vence el ${licencia.fecha_vencimiento}. Proveedor: ${licencia.proveedor}`,
                    'media',
                    licencia.id,
                    'licencia']
            );
            alertasCreadas++;
        }

        connection.release();

        res.json({
            success: true,
            message: `${alertasCreadas} alertas de licencias generadas/actualizadas`,
            alertasGeneradas: alertasCreadas
        });

    } catch (error) {
        next(error);
    }
});

export default router;
