const Cliente = require('../models/Cliente');
const Vehiculo = require('../models/Vehiculo');
const { manejarError } = require('../utils/errores');
const { responderLista, regexBusqueda, elegir } = require('../utils/consulta');

const CAMPOS = ['nombre', 'telefono', 'email', 'direccion', 'rfc'];

/** GET /api/clientes?buscar=&ordenar=&campos=&limite=&pagina= */
exports.listar = async (req, res) => {
    try {
        const filtro = {};
        if (req.query.buscar) {
            const r = regexBusqueda(req.query.buscar);
            filtro.$or = [{ nombre: r }, { email: r }, { telefono: r }, { rfc: r }];
        }
        await responderLista(res, Cliente, filtro, req.query, { ordenPorDefecto: 'nombre' });
    } catch (e) {
        manejarError(res, e, 'Error al obtener los clientes');
    }
};

/** GET /api/clientes/:id */
exports.obtener = async (req, res) => {
    try {
        const cliente = await Cliente.findById(req.params.id);
        if (!cliente) return res.status(404).json({ msg: 'Cliente no encontrado' });
        res.status(200).json(cliente);
    } catch (e) {
        manejarError(res, e, 'Error al obtener el cliente');
    }
};

/** GET /api/clientes/:id/vehiculos */
exports.vehiculos = async (req, res) => {
    try {
        const existe = await Cliente.exists({ _id: req.params.id });
        if (!existe) return res.status(404).json({ msg: 'Cliente no encontrado' });
        const vehiculos = await Vehiculo.find({ cliente: req.params.id }).sort('marca modelo');
        res.status(200).json(vehiculos);
    } catch (e) {
        manejarError(res, e, 'Error al obtener los vehículos del cliente');
    }
};

/** POST /api/clientes */
exports.crear = async (req, res) => {
    try {
        const cliente = await new Cliente(elegir(req.body, CAMPOS)).save();
        res.status(201).json(cliente);
    } catch (e) {
        manejarError(res, e, 'Error al crear el cliente');
    }
};

/** PUT /api/clientes/:id */
exports.actualizar = async (req, res) => {
    try {
        const cliente = await Cliente.findById(req.params.id);
        if (!cliente) return res.status(404).json({ msg: 'Cliente no encontrado' });
        cliente.set(elegir(req.body, CAMPOS));
        await cliente.save();
        res.status(200).json(cliente);
    } catch (e) {
        manejarError(res, e, 'Error al actualizar el cliente');
    }
};

/** DELETE /api/clientes/:id  (no se permite si tiene vehículos) */
exports.eliminar = async (req, res) => {
    try {
        const total = await Vehiculo.countDocuments({ cliente: req.params.id });
        if (total > 0) {
            return res.status(409).json({
                msg: `No se puede eliminar: el cliente tiene ${total} vehículo(s) registrado(s). Elimínalos primero.`,
            });
        }
        const cliente = await Cliente.findByIdAndDelete(req.params.id);
        if (!cliente) return res.status(404).json({ msg: 'Cliente no encontrado' });
        res.status(200).json({ msg: 'Cliente eliminado correctamente', eliminado: cliente });
    } catch (e) {
        manejarError(res, e, 'Error al eliminar el cliente');
    }
};
