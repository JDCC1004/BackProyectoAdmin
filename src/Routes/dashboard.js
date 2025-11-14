// ============================================
// RUTAS DE DASHBOARD
// ============================================

import express from "express";
import { getConnection } from "../Config/database.js";

const router = express.Router();

// Obtener resumen general
router.get("/resumen", async (req, res, next) => {
  try {
    const connection = await getConnection();
    const [result] = await connection.query(`
      SELECT 
        COUNT(*) AS total_activos,
        SUM(CASE WHEN estado = 'disponible' THEN 1 ELSE 0 END) AS disponibles,
        SUM(CASE WHEN estado = 'asignado' THEN 1 ELSE 0 END) AS asignados,
        SUM(CASE WHEN estado = 'en_mantenimiento' THEN 1 ELSE 0 END) AS mantenimiento,
        SUM(CASE WHEN estado = 'descartado' THEN 1 ELSE 0 END) AS descartados,
        COALESCE(SUM(costo_adquisicion), 0) AS valor_total
      FROM activos
    `);
    connection.release();
    res.json({ success: true, data: result[0] });
  } catch (error) {
    next(error);
  }
});

// Activos por categoría
router.get("/por-categoria", async (req, res, next) => {
  try {
    const connection = await getConnection();
    const [rows] = await connection.query(`
      SELECT c.nombre AS categoria, COUNT(a.id) AS total
      FROM activos a
      JOIN categorias_activos c ON a.categoria_id = c.id
      GROUP BY c.id
      ORDER BY total DESC
    `);
    connection.release();
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
});

// Actividad reciente (bitácora)
router.get("/actividad-reciente", async (req, res, next) => {
  try {
    const connection = await getConnection();
    const [rows] = await connection.query(`
      SELECT 
        b.id, 
        u.nombre AS usuario, 
        b.tabla_afectada, 
        b.tipo_operacion, 
        b.descripcion, 
        b.fecha_creacion
      FROM bitacora_cambios b
      LEFT JOIN usuarios u ON b.usuario_id = u.id
      ORDER BY b.fecha_creacion DESC
      LIMIT 10
    `);
    connection.release();
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Error al obtener actividad reciente:", error);
    res.status(500).json({
      success: false,
      message: "Error interno del servidor al obtener la actividad",
      error: error.message
    });
  }
});

export default router; // ✅ IMPORTANTE
