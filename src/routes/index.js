/**
 * Rutas de la API REST de MechaTrack.
 * Cada recurso sigue la convención:
 *   GET    /recurso        → listar (con filtros)
 *   GET    /recurso/:id    → obtener uno
 *   POST   /recurso        → crear
 *   PUT    /recurso/:id    → actualizar
 *   DELETE /recurso/:id    → eliminar
 */
const { Router } = require('express');
const validarId = require('../utils/validarId');
const { requiereSesion } = require('../utils/auth');
const auth = require('../controllers/authController');
const usuarios = require('../controllers/usuariosController');

const clientes = require('../controllers/clientesController');
const vehiculos = require('../controllers/vehiculosController');
const mecanicos = require('../controllers/mecanicosController');
const refacciones = require('../controllers/refaccionesController');
const ordenes = require('../controllers/ordenesController');

const Mecanico = require('../models/Mecanico');
const Refaccion = require('../models/Refaccion');
const OrdenServicio = require('../models/OrdenServicio');

const router = Router();

// ---------- General ----------
router.get('/', (req, res) => {
    res.status(200).json({
        msg: 'API de MechaTrack funcionando correctamente',
        recursos: ['/api/clientes', '/api/vehiculos', '/api/mecanicos', '/api/refacciones', '/api/ordenes', '/api/catalogos'],
    });
});

/** Valores permitidos de los campos tipo enum (los usa el frontend para los <select>). */
router.get('/catalogos', (req, res) => {
    res.status(200).json({
        especialidades: Mecanico.ESPECIALIDADES,
        categorias: Refaccion.CATEGORIAS,
        estados: OrdenServicio.ESTADOS,
        prioridades: OrdenServicio.PRIORIDADES,
    });
});

// ---------- Inicio de sesión ----------
router.post('/auth/login', auth.login);

// Todas las rutas de aquí para abajo necesitan sesión (token)
router.use(requiereSesion);
router.get('/auth/yo', auth.yo);

// ---------- Usuarios (cuentas para entrar al sistema) ----------
router.route('/usuarios').get(usuarios.listar).post(usuarios.crear);
router.route('/usuarios/:id').all(validarId)
    .get(usuarios.obtener).put(usuarios.actualizar).delete(usuarios.eliminar);

// ---------- Clientes ----------
router.route('/clientes').get(clientes.listar).post(clientes.crear);
router.get('/clientes/:id/vehiculos', validarId, clientes.vehiculos);
router.route('/clientes/:id').all(validarId)
    .get(clientes.obtener).put(clientes.actualizar).delete(clientes.eliminar);

// ---------- Vehículos ----------
router.route('/vehiculos').get(vehiculos.listar).post(vehiculos.crear);
router.get('/vehiculos/:id/historial', validarId, vehiculos.historial);
router.route('/vehiculos/:id').all(validarId)
    .get(vehiculos.obtener).put(vehiculos.actualizar).delete(vehiculos.eliminar);

// ---------- Mecánicos ----------
router.route('/mecanicos').get(mecanicos.listar).post(mecanicos.crear);
router.get('/mecanicos/:id/ordenes', validarId, mecanicos.ordenes);
router.route('/mecanicos/:id').all(validarId)
    .get(mecanicos.obtener).put(mecanicos.actualizar).delete(mecanicos.eliminar);

// ---------- Refacciones ----------
router.route('/refacciones').get(refacciones.listar).post(refacciones.crear);
router.get('/refacciones/bajo-stock', refacciones.bajoStock);
router.patch('/refacciones/:id/stock', validarId, refacciones.ajustarStock);
router.route('/refacciones/:id').all(validarId)
    .get(refacciones.obtener).put(refacciones.actualizar).delete(refacciones.eliminar);

// ---------- Órdenes de servicio ----------
router.route('/ordenes').get(ordenes.listar).post(ordenes.crear);
router.get('/ordenes/resumen', ordenes.resumen);
router.patch('/ordenes/:id/estado', validarId, ordenes.cambiarEstado);
router.route('/ordenes/:id').all(validarId)
    .get(ordenes.obtener).put(ordenes.actualizar).delete(ordenes.eliminar);

module.exports = router;
