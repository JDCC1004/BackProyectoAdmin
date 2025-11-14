// ============================================
// RUTAS DE GESTIÓN DE ACTIVOS
// Archivo: routes/activos.js
// Descripción: CRUD completo para activos tecnológicos
// ============================================

import express from 'express';
import { getConnection } from '../Config/database.js';
import { verificarRol } from '../Middlewares/autentication.js';
import { validationResult, body } from 'express-validator';

const router = express.Router();

// ============================================
// VALIDADORES
// ============================================

const validarActivo = [
    body('codigo_activo').notEmpty().withMessage('Código de activo requerido'),
    body('nombre').notEmpty().withMessage('Nombre requerido'),
    body('categoria_id').isInt().withMessage('Categoría inválida'),
    body('marca').optional(),
    body('modelo').optional()
];

/**
 * GET /api/activos
 * Obtener todos los activos con opciones de filtrado avanzado
 * Query parameters:
 * - estado: disponible, asignado, en_mantenimiento, descartado
 * - categoria_id: filtrar por categoría
 * - responsable_id: filtrar por responsable
 * - busqueda: búsqueda por nombre o código
 */
router.get('/', async (req, res, next) => {
    try {
        const { estado, categoria_id, responsable_id, busqueda, pagina = 1, limite = 20 } = req.query;
        const connection = await getConnection();

        // Construir query dinámico con filtros
        let query = 'SELECT * FROM activos WHERE 1=1';
        let parametros = [];

        // Filtro por estado
        if (estado) {
            query += ' AND estado = ?';
            parametros.push(estado);
        }

        // Filtro por categoría
        if (categoria_id) {
            query += ' AND categoria_id = ?';
            parametros.push(categoria_id);
        }

        // Filtro por responsable
        if (responsable_id) {
            query += ' AND responsable_id = ?';
            parametros.push(responsable_id);
        }

        // Búsqueda por nombre o código
        if (busqueda) {
            query += ' AND (nombre LIKE ? OR codigo_activo LIKE ?)';
            const searchTerm = `%${busqueda}%`;
            parametros.push(searchTerm, searchTerm);
        }

        // Paginación
        const offset = (pagina - 1) * limite;
        query += ' LIMIT ? OFFSET ?';
        parametros.push(parseInt(limite), offset);

        // Ejecutar query
        const [activos] = await connection.query(query, parametros);

        // Obtener total de registros
        let countQuery = 'SELECT COUNT(*) as total FROM activos WHERE 1=1';
        let countParams = [];
        if (estado) { countQuery += ' AND estado = ?'; countParams.push(estado); }
        if (categoria_id) { countQuery += ' AND categoria_id = ?'; countParams.push(categoria_id); }
        if (responsable_id) { countQuery += ' AND responsable_id = ?'; countParams.push(responsable_id); }
        if (busqueda) { 
            countQuery += ' AND (nombre LIKE ? OR codigo_activo LIKE ?)';
            const searchTerm = `%${busqueda}%`;
            countParams.push(searchTerm, searchTerm);
        }

        const [countResult] = await connection.query(countQuery, countParams);
        const totalRegistros = countResult[0].total;
        const totalPaginas = Math.ceil(totalRegistros / limite);

        connection.release();

        res.json({
            success: true,
            data: activos,
            paginacion: {
                paginaActual: parseInt(pagina),
                porPagina: parseInt(limite),
                totalRegistros,
                totalPaginas
            }
        });

    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/activos
 * Crear un nuevo activo tecnológico
 * Solo para roles: administrador, empleado
 */
router.post('/', verificarRol(['administrador', 'empleado']), validarActivo, async (req, res, next) => {
    try {
        // Validar errores
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array() });
        }

        const { codigo_activo, nombre, descripcion, categoria_id, estado, marca, modelo, numero_serie, fecha_adquisicion, costo_adquisicion, responsable_id, ubicacion } = req.body;
        const connection = await getConnection();

        // Verificar que el código sea único
        const [activos_existentes] = await connection.query(
            'SELECT id FROM activos WHERE codigo_activo = ?',
            [codigo_activo]
        );

        if (activos_existentes.length > 0) {
            connection.release();
            return res.status(400).json({
                success: false,
                message: 'El código de activo ya existe'
            });
        }

        // Insertar nuevo activo
        const [resultado] = await connection.query(
            `INSERT INTO activos 
            (codigo_activo, nombre, descripcion, categoria_id, estado, marca, modelo, numero_serie, 
             fecha_adquisicion, costo_adquisicion, responsable_id, ubicacion) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [codigo_activo, nombre, descripcion, categoria_id, estado || 'disponible', marca, modelo, numero_serie, fecha_adquisicion, costo_adquisicion, responsable_id, ubicacion]
        );

        // Registrar en bitácora
        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'activos', resultado.insertId, 'INSERT', JSON.stringify(req.body), `Nuevo activo creado: ${nombre}`]
        );

        connection.release();

        res.status(201).json({
            success: true,
            message: 'Activo creado exitosamente',
            activoId: resultado.insertId
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/activos/:id
 * Obtener detalles de un activo específico
 */
router.get('/:id', async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        // Obtener activo con información relacionada
        const [activos] = await connection.query(
            `SELECT a.*, 
                    c.nombre as categoria_nombre,
                    e.nombre as responsable_nombre
             FROM activos a
             LEFT JOIN categorias_activos c ON a.categoria_id = c.id
             LEFT JOIN empleados e ON a.responsable_id = e.id
             WHERE a.id = ?`,
            [id]
        );

        connection.release();

        if (activos.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Activo no encontrado'
            });
        }

        res.json({
            success: true,
            data: activos[0]
        });

    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/activos/:id
 * Actualizar información de un activo
 * Solo para roles: administrador, empleado
 */
router.put('/:id', verificarRol(['administrador', 'empleado']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const { nombre, descripcion, estado, marca, modelo, numero_serie, costo_adquisicion, responsable_id, ubicacion } = req.body;
        const connection = await getConnection();

        // Verificar que el activo existe
        const [activos] = await connection.query('SELECT * FROM activos WHERE id = ?', [id]);
        if (activos.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Activo no encontrado'
            });
        }

        // Actualizar activo
        await connection.query(
            `UPDATE activos 
            SET nombre = ?, descripcion = ?, estado = ?, marca = ?, modelo = ?, numero_serie = ?, costo_adquisicion = ?, responsable_id = ?, ubicacion = ?
            WHERE id = ?`,
            [nombre, descripcion, estado, marca, modelo, numero_serie, costo_adquisicion, responsable_id, ubicacion, id]
        );

        // Registrar en bitácora
        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_anterior, valor_nuevo, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'activos', id, 'UPDATE', JSON.stringify(activos[0]), JSON.stringify(req.body), `Activo actualizado: ${nombre}`]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Activo actualizado exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

/**
 * DELETE /api/activos/:id
 * Eliminar un activo del sistema
 * Solo para administrador
 */
router.delete('/:id', verificarRol(['administrador']), async (req, res, next) => {
    try {
        const { id } = req.params;
        const connection = await getConnection();

        // Verificar que el activo existe
        const [activos] = await connection.query('SELECT * FROM activos WHERE id = ?', [id]);
        if (activos.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'Activo no encontrado'
            });
        }

        // Verificar si el activo tiene asignaciones activas
        const [asignaciones] = await connection.query(
            'SELECT COUNT(*) as total FROM asignaciones WHERE activo_id = ? AND fecha_devolucion IS NULL',
            [id]
        );

        if (asignaciones[0].total > 0) {
            connection.release();
            return res.status(400).json({
                success: false,
                message: 'No se puede descartar un activo con asignaciones activas. Debe registrar la devolución primero.'
            });
        }

        // Eliminación lógica: cambiar estado a "descartado"
        await connection.query(
            'UPDATE activos SET estado = ?, responsable_id = NULL WHERE id = ?',
            ['descartado', id]
        );

        // Registrar en bitácora
        await connection.query(
            'INSERT INTO bitacora_cambios (usuario_id, tabla_afectada, id_registro, tipo_operacion, valor_anterior, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [req.usuario.id, 'activos', id, 'DELETE', JSON.stringify(activos[0]), `Activo descartado: ${activos[0].nombre}`]
        );

        connection.release();

        res.json({
            success: true,
            message: 'Activo descartado exitosamente'
        });

    } catch (error) {
        next(error);
    }
});

export default router;