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
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Nombres de personas: solo letras (con acentos y ñ), espacios, punto, apóstrofo y guion. */
const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]+$/;
/** Marcas y modelos: letras, números, espacios, punto, guion y &. */
const REGEX_MARCA = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .&-]+$/;
/** Colores: solo letras y espacios. */
const REGEX_SOLO_LETRAS = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/;
/** Que el texto tenga al menos una letra (no solo números o símbolos). */
const conLetra = (nombre) => ({
    validator: (v) => v === null || v === undefined || /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(v),
    message: `${nombre} debe tener al menos una letra`,
});
/** Que una fecha no sea futura. */
const noFutura = (nombre) => ({
    validator: (v) => !v || v <= new Date(Date.now() + 24 * 60 * 60 * 1000),
    message: `${nombre} no puede ser una fecha futura`,
});

module.exports = {
    vacioAUndefined, entero, conLetra, noFutura, opcionesEsquema,
    REGEX_TELEFONO, REGEX_EMAIL, REGEX_NOMBRE, REGEX_MARCA, REGEX_SOLO_LETRAS,
};
