/**
 * Configuración de la aplicación Express: middlewares, rutas de la API,
 * archivos estáticos del frontend y manejo de errores.
 */
const path = require('path');
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');

const conectarDB = require('./config/db');
const rutasApi = require('./routes');

const app = express();

// ---------- Middlewares ----------
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Frontend (carpeta /public)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Asegura la conexión a MongoDB antes de atender cualquier ruta de la API
app.use('/api', async (req, res, next) => {
    try {
        await conectarDB();
        next();
    } catch (e) {
        res.status(503).json({ msg: 'No se pudo conectar a la base de datos', error: e.message });
    }
});

// ---------- Rutas ----------
app.use('/api', rutasApi);

// Ruta de API inexistente
app.use('/api', (req, res) => {
    res.status(404).json({ msg: `Ruta ${req.method} ${req.originalUrl} no encontrada` });
});

// Cualquier otra ruta → pantalla principal del frontend
app.use((req, res) => {
    res.status(404).sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ---------- Manejo global de errores ----------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ msg: 'El cuerpo de la petición no es un JSON válido' });
    }
    console.error(err);
    res.status(500).json({ msg: 'Error interno del servidor', error: err.message });
});

module.exports = app;
