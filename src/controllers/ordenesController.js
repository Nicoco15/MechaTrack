const OrdenServicio = require('../models/OrdenServicio');
const Vehiculo = require('../models/Vehiculo');
const Mecanico = require('../models/Mecanico');
const Refaccion = require('../models/Refaccion');
const Cliente = require('../models/Cliente');
const { manejarError, ErrorHttp } = require('../utils/errores');
const { responderLista, regexBusqueda, elegir, validarObjectId, parsearFecha } = require('../utils/consulta');

const POBLAR = [
    { path: 'cliente', select: 'nombre telefono' },
    { path: 'vehiculo', select: 'marca modelo anio placas' },
    { path: 'mecanico', select: 'nombre especialidad' },
];
const CAMPOS_CREAR = ['vehiculo', 'mecanico', 'descripcion', 'diagnostico', 'prioridad', 'manoObra', 'kilometraje'];
const CAMPOS_EDITAR = [...CAMPOS_CREAR, 'estado', 'fechaEntrega'];
const ESTADOS_CERRADOS = ['Entregada', 'Cancelada'];

// ---------------------------------------------------------------------------
// Helpers de negocio
// ---------------------------------------------------------------------------

async function buscarVehiculo(id) {
    if (!id) throw new ErrorHttp(400, 'El vehículo es obligatorio');
    validarObjectId(id, 'vehículo');
    const vehiculo = await Vehiculo.findById(id);
    if (!vehiculo) throw new ErrorHttp(404, 'El vehículo indicado no existe');
    return vehiculo;
}

async function buscarMecanicoActivo(id) {
    if (!id) throw new ErrorHttp(400, 'El mecánico es obligatorio');
    validarObjectId(id, 'mecánico');
    const mecanico = await Mecanico.findById(id);
    if (!mecanico) throw new ErrorHttp(404, 'El mecánico indicado no existe');
    if (!mecanico.activo) throw new ErrorHttp(409, `El mecánico ${mecanico.nombre} está inactivo`);
    return mecanico;
}

/**
 * Valida la lista de refacciones que manda el cliente y le agrega
 * nombre y precio actual. `previas` son las que ya tenía la orden (al editar),
 * para tomar en cuenta las piezas que se devolverán al inventario.
 */
async function prepararRefacciones(lista, previas = []) {
    if (lista === undefined || lista === null) return [];
    if (!Array.isArray(lista)) throw new ErrorHttp(400, '"refacciones" debe ser un arreglo');

    // Junta cantidades si la misma refacción viene repetida
    const cantidades = new Map();
    for (const item of lista) {
        const id = String(item?.refaccion ?? '');
        validarObjectId(id, 'refacción');
        const cantidad = Number(item.cantidad);
        if (!Number.isInteger(cantidad) || cantidad < 1) {
            throw new ErrorHttp(400, 'La cantidad de cada refacción debe ser un entero mayor a 0');
        }
        cantidades.set(id, (cantidades.get(id) || 0) + cantidad);
    }

    const ids = [...cantidades.keys()];
    const encontradas = await Refaccion.find({ _id: { $in: ids } });
    const porId = new Map(encontradas.map((r) => [String(r._id), r]));
    const previasPorId = new Map();
    for (const p of previas) {
        const id = String(p.refaccion);
        previasPorId.set(id, (previasPorId.get(id) || 0) + p.cantidad);
    }

    return ids.map((id) => {
        const ref = porId.get(id);
        if (!ref) throw new ErrorHttp(404, `La refacción ${id} no existe`);
        const disponible = ref.stock + (previasPorId.get(id) || 0);
        const cantidad = cantidades.get(id);
        if (cantidad > disponible) {
            throw new ErrorHttp(409, `Stock insuficiente de "${ref.nombre}": pediste ${cantidad} y hay ${disponible}`);
        }
        return { refaccion: ref._id, nombre: ref.nombre, cantidad, precioUnitario: ref.precio };
    });
}

/** Regresa piezas al inventario. */
async function devolverStock(items) {
    for (const it of items) {
        await Refaccion.updateOne({ _id: it.refaccion }, { $inc: { stock: it.cantidad } });
    }
}

/** Descuenta piezas del inventario de forma atómica; si una falla, revierte las anteriores. */
async function descontarStock(items) {
    const aplicados = [];
    try {
        for (const it of items) {
            const r = await Refaccion.findOneAndUpdate(
                { _id: it.refaccion, stock: { $gte: it.cantidad } },
                { $inc: { stock: -it.cantidad } }
            );
            if (!r) throw new ErrorHttp(409, `Stock insuficiente de "${it.nombre}"`);
            aplicados.push(it);
        }
    } catch (e) {
        await devolverStock(aplicados);
        throw e;
    }
}

const copiaItems = (items) => items.map((i) => ({
    refaccion: i.refaccion, nombre: i.nombre, cantidad: i.cantidad, precioUnitario: i.precioUnitario,
}));

/** Lógica compartida por PUT /:id y PATCH /:id/estado */
async function actualizarOrden(id, body) {
    const orden = await OrdenServicio.findById(id);
    if (!orden) throw new ErrorHttp(404, 'Orden de servicio no encontrada');
    if (ESTADOS_CERRADOS.includes(orden.estado)) {
        throw new ErrorHttp(409, `La orden ${orden.folio} está ${orden.estado.toLowerCase()} y ya no se puede modificar`);
    }

    const datos = elegir(body, CAMPOS_EDITAR);
    const anteriores = copiaItems(orden.refacciones);

    if ('vehiculo' in datos) {
        if (String(datos.vehiculo) !== String(orden.vehiculo)) {
            const vehiculo = await buscarVehiculo(datos.vehiculo);
            orden.vehiculo = vehiculo._id;
            orden.cliente = vehiculo.cliente;
        }
        delete datos.vehiculo;
    }
    if ('mecanico' in datos) {
        if (String(datos.mecanico) !== String(orden.mecanico)) await buscarMecanicoActivo(datos.mecanico);
        else delete datos.mecanico;
    }

    orden.set(datos);
    if (orden.estado === 'Entregada' && !orden.fechaEntrega) orden.fechaEntrega = new Date();

    const cancelando = orden.estado === 'Cancelada';
    let nuevas = null;
    if (!cancelando && Array.isArray(body.refacciones)) {
        nuevas = await prepararRefacciones(body.refacciones, anteriores);
        orden.refacciones = nuevas;
    }

    await orden.validate(); // valida antes de mover inventario

    if (cancelando) {
        await devolverStock(anteriores);
    } else if (nuevas) {
        await devolverStock(anteriores);
        try {
            await descontarStock(nuevas);
        } catch (e) {
            await descontarStock(anteriores).catch(() => {});
            throw e;
        }
    }

    await orden.save();
    return orden.populate(POBLAR);
}

// ---------------------------------------------------------------------------
// Controladores
// ---------------------------------------------------------------------------

/**
 * GET /api/ordenes?estado=&prioridad=&mecanico=&cliente=&vehiculo=&desde=&hasta=&buscar=&ordenar=&campos=
 */
exports.listar = async (req, res) => {
    try {
        const { estado, prioridad, mecanico, cliente, vehiculo, desde, hasta, buscar } = req.query;
        const filtro = {};
        if (estado) filtro.estado = estado;
        if (prioridad) filtro.prioridad = prioridad;
        if (mecanico) filtro.mecanico = validarObjectId(mecanico, 'mecánico');
        if (cliente) filtro.cliente = validarObjectId(cliente, 'cliente');
        if (vehiculo) filtro.vehiculo = validarObjectId(vehiculo, 'vehículo');
        if (desde || hasta) {
            filtro.fechaIngreso = {};
            if (desde) filtro.fechaIngreso.$gte = parsearFecha(desde, 'desde');
            if (hasta) {
                const fin = parsearFecha(hasta, 'hasta');
                fin.setUTCHours(23, 59, 59, 999);
                filtro.fechaIngreso.$lte = fin;
            }
        }
        if (buscar) {
            const r = regexBusqueda(buscar);
            filtro.$or = [{ folio: r }, { descripcion: r }];
        }
        await responderLista(res, OrdenServicio, filtro, req.query, { poblar: POBLAR, ordenPorDefecto: '-fechaIngreso' });
    } catch (e) {
        manejarError(res, e, 'Error al obtener las órdenes de servicio');
    }
};

/** GET /api/ordenes/resumen  → datos del dashboard (agregaciones) */
exports.resumen = async (req, res) => {
    try {
        const [clientes, vehiculos, mecanicos, mecanicosActivos, refacciones, ordenes, porEstado, bajoStock, recientes, topMecanicos] =
            await Promise.all([
                Cliente.countDocuments(),
                Vehiculo.countDocuments(),
                Mecanico.countDocuments(),
                Mecanico.countDocuments({ activo: true }),
                Refaccion.countDocuments(),
                OrdenServicio.countDocuments(),
                OrdenServicio.aggregate([
                    { $group: { _id: '$estado', cantidad: { $sum: 1 }, monto: { $sum: '$total' } } },
                    { $project: { _id: 0, estado: '$_id', cantidad: 1, monto: 1 } },
                ]),
                Refaccion.find({ $expr: { $lte: ['$stock', '$stockMinimo'] } })
                    .select('codigo nombre stock stockMinimo')
                    .sort('stock')
                    .limit(8),
                OrdenServicio.find()
                    .select('folio estado prioridad total fechaIngreso cliente vehiculo mecanico')
                    .populate(POBLAR)
                    .sort('-createdAt')
                    .limit(6),
                OrdenServicio.aggregate([
                    { $match: { estado: { $ne: 'Cancelada' } } },
                    { $group: { _id: '$mecanico', ordenes: { $sum: 1 }, monto: { $sum: '$total' } } },
                    { $sort: { ordenes: -1, monto: -1 } },
                    { $limit: 5 },
                    { $lookup: { from: 'mecanicos', localField: '_id', foreignField: '_id', as: 'm' } },
                    { $unwind: '$m' },
                    { $project: { _id: 0, nombre: '$m.nombre', especialidad: '$m.especialidad', ordenes: 1, monto: 1 } },
                ]),
            ]);

        // Ordena los estados según el flujo del taller
        porEstado.sort((a, b) => OrdenServicio.ESTADOS.indexOf(a.estado) - OrdenServicio.ESTADOS.indexOf(b.estado));
        const ingresos = porEstado
            .filter((e) => ['Terminada', 'Entregada'].includes(e.estado))
            .reduce((suma, e) => suma + e.monto, 0);
        const abiertas = porEstado
            .filter((e) => ['Pendiente', 'En proceso'].includes(e.estado))
            .reduce((suma, e) => suma + e.cantidad, 0);

        res.status(200).json({
            totales: { clientes, vehiculos, mecanicos, mecanicosActivos, refacciones, ordenes, ordenesAbiertas: abiertas },
            ingresos: Math.round(ingresos * 100) / 100,
            porEstado,
            bajoStock,
            recientes,
            topMecanicos,
        });
    } catch (e) {
        manejarError(res, e, 'Error al generar el resumen');
    }
};

/** GET /api/ordenes/:id */
exports.obtener = async (req, res) => {
    try {
        const orden = await OrdenServicio.findById(req.params.id)
            .populate({ path: 'cliente', select: 'nombre telefono email' })
            .populate({ path: 'vehiculo', select: 'marca modelo anio placas color kilometraje' })
            .populate({ path: 'mecanico', select: 'nombre especialidad telefono' })
            .populate({ path: 'refacciones.refaccion', select: 'codigo nombre stock' });
        if (!orden) return res.status(404).json({ msg: 'Orden de servicio no encontrada' });
        res.status(200).json(orden);
    } catch (e) {
        manejarError(res, e, 'Error al obtener la orden de servicio');
    }
};

/** POST /api/ordenes  → crea la orden y descuenta las refacciones del inventario */
exports.crear = async (req, res) => {
    try {
        const datos = elegir(req.body, CAMPOS_CREAR);
        const vehiculo = await buscarVehiculo(datos.vehiculo);
        await buscarMecanicoActivo(datos.mecanico);
        const items = await prepararRefacciones(req.body.refacciones);

        const orden = new OrdenServicio({ ...datos, cliente: vehiculo.cliente, refacciones: items, estado: 'Pendiente' });
        await orden.validate();

        await descontarStock(items);
        try {
            await orden.save();
        } catch (e) {
            await devolverStock(items);
            throw e;
        }

        // Actualiza el kilometraje del vehículo si el de la orden es mayor
        if (Number.isInteger(orden.kilometraje) && orden.kilometraje > (vehiculo.kilometraje || 0)) {
            await Vehiculo.updateOne({ _id: vehiculo._id }, { kilometraje: orden.kilometraje });
        }

        await orden.populate(POBLAR);
        res.status(201).json(orden);
    } catch (e) {
        manejarError(res, e, 'Error al crear la orden de servicio');
    }
};

/** PUT /api/ordenes/:id */
exports.actualizar = async (req, res) => {
    try {
        const orden = await actualizarOrden(req.params.id, req.body);
        res.status(200).json(orden);
    } catch (e) {
        manejarError(res, e, 'Error al actualizar la orden de servicio');
    }
};

/** PATCH /api/ordenes/:id/estado  { "estado": "En proceso" } */
exports.cambiarEstado = async (req, res) => {
    try {
        if (!req.body.estado) throw new ErrorHttp(400, 'Indica el nuevo estado');
        const orden = await actualizarOrden(req.params.id, { estado: req.body.estado });
        res.status(200).json(orden);
    } catch (e) {
        manejarError(res, e, 'Error al cambiar el estado de la orden');
    }
};

/** DELETE /api/ordenes/:id  → si la orden seguía abierta, regresa las piezas al inventario */
exports.eliminar = async (req, res) => {
    try {
        const orden = await OrdenServicio.findById(req.params.id);
        if (!orden) return res.status(404).json({ msg: 'Orden de servicio no encontrada' });
        if (!ESTADOS_CERRADOS.includes(orden.estado)) await devolverStock(orden.refacciones);
        await orden.deleteOne();
        res.status(200).json({ msg: `Orden ${orden.folio} eliminada correctamente`, eliminado: orden });
    } catch (e) {
        manejarError(res, e, 'Error al eliminar la orden de servicio');
    }
};
