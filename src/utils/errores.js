/**
 * Utilidades para responder errores con el código HTTP adecuado.
 */

/** Error con código HTTP, para lanzarlo desde los controladores. */
class ErrorHttp extends Error {
    constructor(status, mensaje) {
        super(mensaje);
        this.status = status;
    }
}

/**
 * Traduce cualquier error a una respuesta JSON con su código:
 *  400 → validación / ID inválido   409 → duplicado o conflicto
 *  404 → no encontrado              500 → error inesperado
 */
function manejarError(res, e, mensajeGenerico) {
    if (e instanceof ErrorHttp) {
        return res.status(e.status).json({ msg: e.message });
    }
    if (e.name === 'ValidationError') {
        const errores = Object.values(e.errors).map((err) => ({
            campo: err.path,
            mensaje: err.kind === 'Number' || err.name === 'CastError'
                ? `El valor de "${err.path}" no es válido`
                : err.message,
        }));
        return res.status(400).json({ msg: 'Datos inválidos: revisa los campos marcados', errores });
    }
    if (e.name === 'CastError') {
        return res.status(400).json({ msg: `Valor inválido para "${e.path}"` });
    }
    if (e.code === 11000) {
        const campo = Object.keys(e.keyValue || {})[0] || 'campo';
        return res.status(409).json({
            msg: `Ya existe un registro con ese ${campo} (${e.keyValue?.[campo]})`,
            errores: [{ campo, mensaje: 'Este valor ya está registrado' }],
        });
    }
    console.error(e);
    return res.status(500).json({ msg: mensajeGenerico, error: e.message });
}

module.exports = { ErrorHttp, manejarError };
