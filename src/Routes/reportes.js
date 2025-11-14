// ============================================
// RUTAS DE REPORTES Y DASHBOARDS
// Archivo: Routes/reportes.js
// Descripción: Generación de reportes y estadísticas
// ============================================

import express from 'express';
import { getConnection } from '../Config/database.js';
import { verificarRol } from '../Middlewares/autentication.js';

const router = express.Router();

/**
 * GET /api/reportes/resumen
 * Obtener resumen general del inventario
 */
router.get('/resumen', async (req, res, next) => {
    try {
        const connection = await getConnection();

        // Total de activos por estado
        const [activosPorEstado] = await connection.query(
            `SELECT estado, COUNT(*) as cantidad FROM activos GROUP BY estado`
        );

        // Total de activos por categoría
        const [activosPorCategoria] = await connection.query(
            `SELECT ca.nombre, COUNT(a.id) as cantidad 
             FROM categorias_activos ca
             LEFT JOIN activos a ON ca.id = a.categoria_id
             GROUP BY ca.id, ca.nombre`
        );

        // Total de licencias
        const [totalLicencias] = await connection.query(
            `SELECT COUNT(*) as total FROM licencias`
        );

        // Licencias por estado
        const [licenciasPorEstado] = await connection.query(
            `SELECT estado, COUNT(*) as cantidad FROM licencias GROUP BY estado`
        );

        // Licencias próximas a vencer (próximos 30 días)
        const [licenciasProximas] = await connection.query(
            `SELECT nombre_software, fecha_vencimiento, proveedor, estado 
             FROM licencias 
             WHERE estado IN ('proxima_a_vencer', 'vencida')
             ORDER BY fecha_vencimiento ASC
             LIMIT 10`
        );

        // Total de activos
        const [totalActivos] = await connection.query(
            `SELECT COUNT(*) as total FROM activos`
        );

        // Activos asignados
        const [activosAsignados] = await connection.query(
            `SELECT COUNT(*) as total FROM activos WHERE estado = 'asignado'`
        );

        // Costo total de activos
        const [costoTotal] = await connection.query(
            `SELECT SUM(costo_adquisicion) as total FROM activos`
        );

        // Costo total de licencias
        const [costoLicencias] = await connection.query(
            `SELECT SUM(costo_anual) as total FROM licencias`
        );

        connection.release();

        res.json({
            success: true,
            data: {
                activos: {
                    total: totalActivos[0].total,
                    asignados: activosAsignados[0].total,
                    disponibles: totalActivos[0].total - activosAsignados[0].total,
                    porEstado: activosPorEstado,
                    porCategoria: activosPorCategoria,
                    costoTotal: costoTotal[0].total || 0
                },
                licencias: {
                    total: totalLicencias[0].total,
                    porEstado: licenciasPorEstado,
                    proximasAVencer: licenciasProximas,
                    costoAnual: costoLicencias[0].total || 0
                }
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/reportes/activos
 * Reporte detallado de activos
 */
router.get('/activos', async (req, res, next) => {
    try {
        const { categoria_id, estado, responsable_id } = req.query;
        const connection = await getConnection();

        let query = `SELECT a.*, 
                           ca.nombre as categoria_nombre,
                           e.nombre as responsable_nombre
                    FROM activos a
                    LEFT JOIN categorias_activos ca ON a.categoria_id = ca.id
                    LEFT JOIN empleados e ON a.responsable_id = e.id
                    WHERE 1=1`;
        let parametros = [];

        if (categoria_id) {
            query += ' AND a.categoria_id = ?';
            parametros.push(categoria_id);
        }

        if (estado) {
            query += ' AND a.estado = ?';
            parametros.push(estado);
        }

        if (responsable_id) {
            query += ' AND a.responsable_id = ?';
            parametros.push(responsable_id);
        }

        query += ' ORDER BY a.fecha_creacion DESC';

        const [activos] = await connection.query(query, parametros);
        connection.release();

        res.json({
            success: true,
            data: activos,
            totalRegistros: activos.length
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/reportes/licencias
 * Reporte detallado de licencias
 */
router.get('/licencias', async (req, res, next) => {
    try {
        const { estado, proveedor, vencidas } = req.query;
        const connection = await getConnection();

        let query = 'SELECT * FROM licencias WHERE 1=1';
        let parametros = [];

        if (estado) {
            query += ' AND estado = ?';
            parametros.push(estado);
        }

        if (proveedor) {
            query += ' AND proveedor = ?';
            parametros.push(proveedor);
        }

        if (vencidas === 'true') {
            query += ' AND estado = \'vencida\'';
        }

        query += ' ORDER BY fecha_vencimiento ASC';

        const [licencias] = await connection.query(query, parametros);
        connection.release();

        res.json({
            success: true,
            data: licencias,
            totalRegistros: licencias.length
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/reportes/activos-por-empleado
 * Reporte de activos asignados por empleado
 */
router.get('/activos-por-empleado', async (req, res, next) => {
    try {
        const connection = await getConnection();

        const [resultados] = await connection.query(
            `SELECT e.id, e.nombre, e.email, e.cargo,
                    COUNT(a.id) as cantidad_activos,
                    GROUP_CONCAT(a.nombre SEPARATOR ', ') as activos_asignados
             FROM empleados e
             LEFT JOIN activos a ON e.id = a.responsable_id
             GROUP BY e.id, e.nombre, e.email, e.cargo
             ORDER BY e.nombre ASC`
        );

        connection.release();

        res.json({
            success: true,
            data: resultados
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/reportes/mantenimiento
 * Reporte de activos que requieren mantenimiento
 */
router.get('/mantenimiento', async (req, res, next) => {
    try {
        const connection = await getConnection();

        const [resultados] = await connection.query(
            `SELECT a.*, 
                    ca.nombre as categoria_nombre,
                    e.nombre as responsable_nombre,
                    DATEDIFF(CURDATE(), a.fecha_adquisicion) as dias_en_uso
             FROM activos a
             LEFT JOIN categorias_activos ca ON a.categoria_id = ca.id
             LEFT JOIN empleados e ON a.responsable_id = e.id
             WHERE a.estado IN ('asignado', 'disponible')
             AND DATEDIFF(CURDATE(), a.fecha_adquisicion) > 365
             ORDER BY dias_en_uso DESC`
        );

        connection.release();

        res.json({
            success: true,
            data: resultados,
            totalRegistros: resultados.length
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/reportes/analisis-costos
 * Análisis de costos de activos y licencias
 */
router.get('/analisis-costos', async (req, res, next) => {
    try {
        const connection = await getConnection();

        // Costo por categoría
        const [costosPorCategoria] = await connection.query(
            `SELECT ca.nombre,
                    COUNT(a.id) as cantidad,
                    SUM(a.costo_adquisicion) as costo_total,
                    AVG(a.costo_adquisicion) as costo_promedio
             FROM categorias_activos ca
             LEFT JOIN activos a ON ca.id = a.categoria_id
             GROUP BY ca.id, ca.nombre
             HAVING COUNT(a.id) > 0
             ORDER BY costo_total DESC`
        );

        // Análisis de licencias
        const [analisisLicencias] = await connection.query(
            `SELECT proveedor,
                    COUNT(*) as cantidad_licencias,
                    SUM(costo_anual) as costo_anual_total,
                    AVG(costo_anual) as costo_promedio
             FROM licencias
             GROUP BY proveedor
             ORDER BY costo_anual_total DESC`
        );

        connection.release();

        res.json({
            success: true,
            data: {
                costosPorCategoria,
                analisisLicencias
            }
        });

    } catch (error) {
        next(error);
    }
});

export default router;
