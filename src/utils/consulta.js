/**
 * Helpers para consultas: ordenamiento, proyección, paginación,
 * búsqueda por texto y selección de campos permitidos.
 */
const mongoose = require('mongoose');
const { ErrorHttp } = require('./errores');

/**
 * Lee de la query string:
 *  ?ordenar=-precio,nombre   → sort
 *  ?campos=nombre,telefono   → proyección (select)
 *  ?limite=20&pagina=2       → paginación
 */
function opcionesConsulta(query, ordenPorDefecto = '-createdAt') {
    const limite = Math.min(Math.max(parseInt(query.limite, 10) || 200, 1), 500);
    const pagina = Math.max(parseInt(query.pagina, 10) || 1, 1);
    return {
        ordenar: query.ordenar ? String(query.ordenar).split(',').join(' ') : ordenPorDefecto,
        campos: query.campos ? String(query.campos).split(',').join(' ') : '',
        limite,
        saltar: (pagina - 1) * limite,
    };
}

/** Ejecuta find + count y responde la lista (con el total en el header X-Total-Count). */
async function responderLista(res, Modelo, filtro, query, { poblar = [], ordenPorDefecto } = {}) {
    const o = opcionesConsulta(query, ordenPorDefecto);
    let consulta = Modelo.find(filtro).select(o.campos).sort(o.ordenar).skip(o.saltar).limit(o.limite);
    for (const p of poblar) consulta = consulta.populate(p);
    const [datos, total] = await Promise.all([consulta, Modelo.countDocuments(filtro)]);
    res.set('X-Total-Count', String(total));
    return res.status(200).json(datos);
}

/** Expresión regular segura (insensible a mayúsculas) a partir de texto del usuario. */
function regexBusqueda(texto) {
    const limpio = String(texto).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(limpio, 'i');
}

/** Copia solo los campos permitidos del body (evita que el cliente mande _id, createdAt, etc.). */
function elegir(body = {}, campos) {
    const resultado = {};
    for (const c of campos) {
        if (Object.prototype.hasOwnProperty.call(body, c)) resultado[c] = body[c];
    }
    return resultado;
}

/** Valida un ObjectId que viene en la query o en el body. */
function validarObjectId(valor, nombre) {
    if (!mongoose.isValidObjectId(valor)) {
        throw new ErrorHttp(400, `El ${nombre} indicado no es un ID válido`);
    }
    return valor;
}

/** Convierte "YYYY-MM-DD" en Date o lanza 400. */
function parsearFecha(valor, nombre) {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) throw new ErrorHttp(400, `La fecha "${nombre}" no es válida`);
    return fecha;
}

module.exports = { opcionesConsulta, responderLista, regexBusqueda, elegir, validarObjectId, parsearFecha };
