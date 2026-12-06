const Vehiculo = require('../models/Vehiculo');
const Cliente = require('../models/Cliente');
const OrdenServicio = require('../models/OrdenServicio');
const { manejarError, ErrorHttp } = require('../utils/errores');
const { responderLista, regexBusqueda, elegir, validarObjectId } = require('../utils/consulta');

const CAMPOS = ['cliente', 'marca', 'modelo', 'anio', 'placas', 'color', 'kilometraje', 'vin'];
const POBLAR_CLIENTE = { path: 'cliente', select: 'nombre telefono email' };

/** Verifica que el cliente exista antes de asociarle un vehículo. */
async function verificarCliente(id) {
    if (id === undefined || id === null || id === '') return; // lo valida el esquema (required)
    validarObjectId(id, 'cliente');
    if (!(await Cliente.exists({ _id: id }))) throw new ErrorHttp(404, 'El cliente indicado no existe');
}

/** GET /api/vehiculos?cliente=&marca=&anioMin=&anioMax=&buscar=&ordenar=&campos= */
exports.listar = async (req, res) => {
    try {
        const { cliente, marca, anioMin, anioMax, buscar } = req.query;
        const filtro = {};
        if (cliente) filtro.cliente = validarObjectId(cliente, 'cliente');
        if (marca) filtro.marca = regexBusqueda(marca);
        if (anioMin || anioMax) {
            filtro.anio = {};
            if (anioMin) filtro.anio.$gte = Number(anioMin);
            if (anioMax) filtro.anio.$lte = Number(anioMax);
        }
        if (buscar) {
            const r = regexBusqueda(buscar);
            filtro.$or = [{ placas: r }, { marca: r }, { modelo: r }, { vin: r }];
        }
        await responderLista(res, Vehiculo, filtro, req.query, { poblar: [POBLAR_CLIENTE] });
    } catch (e) {
        manejarError(res, e, 'Error al obtener los vehículos');
    }
};

/** GET /api/vehiculos/:id */
exports.obtener = async (req, res) => {
    try {
        const vehiculo = await Vehiculo.findById(req.params.id).populate(POBLAR_CLIENTE);
        if (!vehiculo) return res.status(404).json({ msg: 'Vehículo no encontrado' });
        res.status(200).json(vehiculo);
    } catch (e) {
        manejarError(res, e, 'Error al obtener el vehículo');
    }
};

/** GET /api/vehiculos/:id/historial  → órdenes de servicio del vehículo */
exports.historial = async (req, res) => {
    try {
        if (!(await Vehiculo.exists({ _id: req.params.id }))) {
            return res.status(404).json({ msg: 'Vehículo no encontrado' });
        }
        const ordenes = await OrdenServicio.find({ vehiculo: req.params.id })
            .select('folio descripcion estado total fechaIngreso fechaEntrega mecanico')
            .populate('mecanico', 'nombre')
            .sort('-fechaIngreso');
        res.status(200).json(ordenes);
    } catch (e) {
        manejarError(res, e, 'Error al obtener el historial del vehículo');
    }
};

/** POST /api/vehiculos */
exports.crear = async (req, res) => {
    try {
        const datos = elegir(req.body, CAMPOS);
        await verificarCliente(datos.cliente);
        const vehiculo = await new Vehiculo(datos).save();
        await vehiculo.populate(POBLAR_CLIENTE);
        res.status(201).json(vehiculo);
    } catch (e) {
        manejarError(res, e, 'Error al registrar el vehículo');
    }
};

/** PUT /api/vehiculos/:id */
exports.actualizar = async (req, res) => {
    try {
        const vehiculo = await Vehiculo.findById(req.params.id);
        if (!vehiculo) return res.status(404).json({ msg: 'Vehículo no encontrado' });
        const datos = elegir(req.body, CAMPOS);
        if ('cliente' in datos) await verificarCliente(datos.cliente);
        vehiculo.set(datos);
        await vehiculo.save();
        await vehiculo.populate(POBLAR_CLIENTE);
        res.status(200).json(vehiculo);
    } catch (e) {
        manejarError(res, e, 'Error al actualizar el vehículo');
    }
};

/** DELETE /api/vehiculos/:id  (no se permite si tiene órdenes) */
exports.eliminar = async (req, res) => {
    try {
        const total = await OrdenServicio.countDocuments({ vehiculo: req.params.id });
        if (total > 0) {
            return res.status(409).json({
                msg: `No se puede eliminar: el vehículo tiene ${total} orden(es) de servicio en su historial.`,
            });
        }
        const vehiculo = await Vehiculo.findByIdAndDelete(req.params.id);
        if (!vehiculo) return res.status(404).json({ msg: 'Vehículo no encontrado' });
        res.status(200).json({ msg: 'Vehículo eliminado correctamente', eliminado: vehiculo });
    } catch (e) {
        manejarError(res, e, 'Error al eliminar el vehículo');
    }
};
