/** Opciones y helpers compartidos por los esquemas. */

/** Convierte cadenas vacías en undefined para que el campo opcional se elimine. */
const vacioAUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

/** Validador de números enteros. */
const entero = (nombre) => ({
    validator: (v) => v === null || v === undefined || Number.isInteger(v),
    message: `${nombre} debe ser un número entero`,
});

const opcionesEsquema = {
    timestamps: true, // createdAt y updatedAt automáticos
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
    id: false,
};

const REGEX_TELEFONO = /^\d{10}$/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = { vacioAUndefined, entero, opcionesEsquema, REGEX_TELEFONO, REGEX_EMAIL };
