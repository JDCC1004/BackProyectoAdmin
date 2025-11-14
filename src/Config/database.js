// ============================================
// CONFIGURACIÓN DE LA CONEXIÓN A LA BASE DE DATOS
// Archivo: Config/database.js
// Descripción: Configuración y conexión a MySQL con pool de conexiones
// ============================================

import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

// Cargar variables de entorno
dotenv.config();

/**
 * Crear pool de conexiones a MySQL
 * Las conexiones se reutilizan para mejorar rendimiento
 */
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10, // Máximo de conexiones en el pool
    queueLimit: 0 // Sin límite de colas de espera
});

/**
 * Verificar conexión a la base de datos al iniciar
 */
const verificarConexion = async () => {
    try {
        const connection = await pool.getConnection();
        console.log('Conexión exitosa a la base de datos MySQL');
        console.log(`Base de datos: ${process.env.DB_NAME}`);
        console.log(`Host: ${process.env.DB_HOST}:${process.env.DB_PORT || 3306}`);
        connection.release();
    } catch (error) {
        console.error('❌ Error al conectar a la base de datos:', error.message);
        process.exit(1); // Terminar la aplicación si no hay conexión
    }
};

// Verificar conexión al cargar el módulo
verificarConexion();

/**
 * Obtener una conexión del pool
 * @returns {Promise} - Retorna una conexión disponible
 */
const getConnection = async () => {
    try {
        const connection = await pool.getConnection();
        return connection;
    } catch (error) {
        console.error('Error al obtener conexión de la base de datos:', error);
        throw error;
    }
};

// Exportar el pool y la función de conexión
export { pool, getConnection };
