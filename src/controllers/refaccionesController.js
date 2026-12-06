const Refaccion = require('../models/Refaccion');
const OrdenServicio = require('../models/OrdenServicio');
const { manejarError, ErrorHttp } = require('../utils/errores');
const { responderLista, regexBusqueda, elegir } = require('../utils/consulta');

const CAMPOS = ['codigo', 'nombre', 'categoria', 'marca', 'precio', 'stock', 'stockMinimo', 'proveedor'];
const FILTRO_BAJO_STOCK = { $expr: { $lte: ['$stock', '$stockMinimo'] } };

/** GET /api/refacciones?categoria=&buscar=&bajoStock=true&precioMin=&precioMax=&ordenar=&campos= */
exports.listar = async (req, res) => {
    try {
        const { categoria, buscar, bajoStock, precioMin, precioMax } = req.query;
        const filtro = {};
        if (categoria) filtro.categoria = categoria;
        if (bajoStock === 'true') Object.assign(filtro, FILTRO_BAJO_STOCK);
        if (precioMin || precioMax) {
            filtro.precio = {};
            if (precioMin) filtro.precio.$gte = Number(precioMin);
            if (precioMax) filtro.precio.$lte = Number(precioMax);
        }
        if (buscar) {
            const r = regexBusqueda(buscar);
            filtro.$or = [{ nombre: r }, { codigo: r }, { marca: r }, { proveedor: r }];
        }
        await responderLista(res, Refaccion, filtro, req.query, { ordenPorDefecto: 'nombre' });
    } catch (e) {
        manejarError(res, e, 'Error al obtener las refacciones');
    }
};

/** GET /api/refacciones/bajo-stock  → refacciones que hay que resurtir */
exports.bajoStock = async (req, res) => {
    try {
        const refacciones = await Refaccion.find(FILTRO_BAJO_STOCK).sort('stock nombre');
        res.status(200).json(refacciones);
    } catch (e) {
        manejarError(res, e, 'Error al obtener las refacciones con bajo stock');
    }
};

/** GET /api/refacciones/:id */
exports.obtener = async (req, res) => {
    try {
        const refaccion = await Refaccion.findById(req.params.id);
        if (!refaccion) return res.status(404).json({ msg: 'Refacción no encontrada' });
        res.status(200).json(refaccion);
    } catch (e) {
        manejarError(res, e, 'Error al obtener la refacción');
    }
};

/** POST /api/refacciones */
exports.crear = async (req, res) => {
    try {
        const refaccion = await new Refaccion(elegir(req.body, CAMPOS)).save();
        res.status(201).json(refaccion);
    } catch (e) {
        manejarError(res, e, 'Error al registrar la refacción');
    }
};

/** PUT /api/refacciones/:id */
exports.actualizar = async (req, res) => {
    try {
        const refaccion = await Refaccion.findById(req.params.id);
        if (!refaccion) return res.status(404).json({ msg: 'Refacción no encontrada' });
        refaccion.set(elegir(req.body, CAMPOS));
        await refaccion.save();
        res.status(200).json(refaccion);
    } catch (e) {
        manejarError(res, e, 'Error al actualizar la refacción');
    }
};

/** PATCH /api/refacciones/:id/stock  { "cantidad": 10 }  (positiva = entrada, negativa = salida) */
exports.ajustarStock = async (req, res) => {
    try {
        const cantidad = Number(req.body.cantidad);
        if (!Number.isInteger(cantidad) || cantidad === 0) {
            throw new ErrorHttp(400, 'La cantidad debe ser un número entero distinto de 0');
        }
        const actual = await Refaccion.findById(req.params.id);
        if (!actual) return res.status(404).json({ msg: 'Refacción no encontrada' });

        const refaccion = await Refaccion.findOneAndUpdate(
            { _id: req.params.id, stock: { $gte: -cantidad } },
            { $inc: { stock: cantidad } },
            { new: true }
        );
        if (!refaccion) {
            throw new ErrorHttp(409, `Stock insuficiente: solo hay ${actual.stock} pieza(s) de ${actual.nombre}`);
        }
        res.status(200).json(refaccion);
    } catch (e) {
        manejarError(res, e, 'Error al ajustar el stock');
    }
};

/** DELETE /api/refacciones/:id  (no se permite si ya se usó en alguna orden) */
exports.eliminar = async (req, res) => {
    try {
        const usada = await OrdenServicio.exists({ 'refacciones.refaccion': req.params.id });
        if (usada) {
            return res.status(409).json({
                msg: 'No se puede eliminar: la refacción ya se usó en órdenes de servicio.',
            });
        }
        const refaccion = await Refaccion.findByIdAndDelete(req.params.id);
        if (!refaccion) return res.status(404).json({ msg: 'Refacción no encontrada' });
        res.status(200).json({ msg: 'Refacción eliminada correctamente', eliminado: refaccion });
    } catch (e) {
        manejarError(res, e, 'Error al eliminar la refacción');
    }
};
