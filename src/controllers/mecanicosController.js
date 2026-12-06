const Mecanico = require('../models/Mecanico');
const OrdenServicio = require('../models/OrdenServicio');
const { manejarError, ErrorHttp } = require('../utils/errores');
const { responderLista, regexBusqueda, elegir } = require('../utils/consulta');

const CAMPOS = ['nombre', 'telefono', 'email', 'especialidad', 'activo', 'fechaIngreso'];

/** GET /api/mecanicos?especialidad=&activo=true|false&buscar=&ordenar=&campos= */
exports.listar = async (req, res) => {
    try {
        const { especialidad, activo, buscar } = req.query;
        const filtro = {};
        if (especialidad) filtro.especialidad = especialidad;
        if (activo !== undefined && activo !== '') {
            if (!['true', 'false'].includes(activo)) throw new ErrorHttp(400, 'El filtro "activo" debe ser true o false');
            filtro.activo = activo === 'true';
        }
        if (buscar) {
            const r = regexBusqueda(buscar);
            filtro.$or = [{ nombre: r }, { email: r }, { telefono: r }];
        }
        await responderLista(res, Mecanico, filtro, req.query, { ordenPorDefecto: 'nombre' });
    } catch (e) {
        manejarError(res, e, 'Error al obtener los mecánicos');
    }
};

/** GET /api/mecanicos/:id */
exports.obtener = async (req, res) => {
    try {
        const mecanico = await Mecanico.findById(req.params.id);
        if (!mecanico) return res.status(404).json({ msg: 'Mecánico no encontrado' });
        res.status(200).json(mecanico);
    } catch (e) {
        manejarError(res, e, 'Error al obtener el mecánico');
    }
};

/** GET /api/mecanicos/:id/ordenes?estado= */
exports.ordenes = async (req, res) => {
    try {
        if (!(await Mecanico.exists({ _id: req.params.id }))) {
            return res.status(404).json({ msg: 'Mecánico no encontrado' });
        }
        const filtro = { mecanico: req.params.id };
        if (req.query.estado) filtro.estado = req.query.estado;
        const ordenes = await OrdenServicio.find(filtro)
            .select('folio descripcion estado prioridad total fechaIngreso vehiculo')
            .populate('vehiculo', 'marca modelo placas')
            .sort('-fechaIngreso');
        res.status(200).json(ordenes);
    } catch (e) {
        manejarError(res, e, 'Error al obtener las órdenes del mecánico');
    }
};

/** POST /api/mecanicos */
exports.crear = async (req, res) => {
    try {
        const mecanico = await new Mecanico(elegir(req.body, CAMPOS)).save();
        res.status(201).json(mecanico);
    } catch (e) {
        manejarError(res, e, 'Error al registrar el mecánico');
    }
};

/** PUT /api/mecanicos/:id */
exports.actualizar = async (req, res) => {
    try {
        const mecanico = await Mecanico.findById(req.params.id);
        if (!mecanico) return res.status(404).json({ msg: 'Mecánico no encontrado' });
        mecanico.set(elegir(req.body, CAMPOS));
        await mecanico.save();
        res.status(200).json(mecanico);
    } catch (e) {
        manejarError(res, e, 'Error al actualizar el mecánico');
    }
};

/** DELETE /api/mecanicos/:id  (si tiene órdenes, se sugiere desactivarlo) */
exports.eliminar = async (req, res) => {
    try {
        const total = await OrdenServicio.countDocuments({ mecanico: req.params.id });
        if (total > 0) {
            return res.status(409).json({
                msg: `No se puede eliminar: el mecánico tiene ${total} orden(es) asignada(s). Márcalo como inactivo.`,
            });
        }
        const mecanico = await Mecanico.findByIdAndDelete(req.params.id);
        if (!mecanico) return res.status(404).json({ msg: 'Mecánico no encontrado' });
        res.status(200).json({ msg: 'Mecánico eliminado correctamente', eliminado: mecanico });
    } catch (e) {
        manejarError(res, e, 'Error al eliminar el mecánico');
    }
};
