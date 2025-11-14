// ============================================
// RUTAS DE CATEGORÍAS DE ACTIVOS
// Archivo: Routes/categorias.js
// Descripción: CRUD básico para categorías de activos
// ============================================

import express from "express";
import { getConnection } from "../Config/database.js";
import { verificarRol } from "../Middlewares/autentication.js";
import { body, validationResult } from "express-validator";

const router = express.Router();

/**
 * GET /api/categorias
 * Obtener todas las categorías de activos
 */
router.get("/", async (req, res, next) => {
  try {
    const connection = await getConnection();
    const [categorias] = await connection.query("SELECT * FROM categorias_activos");
    connection.release();

    res.json({
      success: true,
      data: categorias,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/categorias
 * Crear una nueva categoría
 * Solo roles: administrador
 */
router.post(
  "/",
  verificarRol(["administrador"]),
  body("nombre").notEmpty().withMessage("Nombre de categoría requerido"),
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { nombre, descripcion } = req.body;
      const connection = await getConnection();

      // Verificar duplicados
      const [existente] = await connection.query(
        "SELECT id FROM categorias_activos WHERE nombre = ?",
        [nombre]
      );

      if (existente.length > 0) {
        connection.release();
        return res.status(400).json({
          success: false,
          message: "La categoría ya existe",
        });
      }

      const [resultado] = await connection.query(
        "INSERT INTO categorias_activos (nombre, descripcion) VALUES (?, ?)",
        [nombre, descripcion || null]
      );

      connection.release();

      res.status(201).json({
        success: true,
        message: "Categoría creada exitosamente",
        categoriaId: resultado.insertId,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/categorias/:id
 * Eliminar una categoría (solo administrador)
 */
router.delete("/:id", verificarRol(["administrador"]), async (req, res, next) => {
  try {
    const { id } = req.params;
    const connection = await getConnection();

    // Verificar si la categoría está en uso
    const [enUso] = await connection.query(
      "SELECT COUNT(*) as total FROM activos WHERE categoria_id = ?",
      [id]
    );

    if (enUso[0].total > 0) {
      connection.release();
      return res.status(400).json({
        success: false,
        message: "No se puede eliminar la categoría porque está en uso por activos",
      });
    }

    await connection.query("DELETE FROM categorias_activos WHERE id = ?", [id]);
    connection.release();

    res.json({
      success: true,
      message: "Categoría eliminada correctamente",
    });
  } catch (error) {
    next(error);
  }
});

export default router;