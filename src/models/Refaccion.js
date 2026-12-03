const { Schema, model } = require('mongoose');
const { vacioAUndefined, entero, opcionesEsquema } = require('./comun');

const CATEGORIAS = [
    'Motor', 'Frenos', 'Suspensión', 'Eléctrico', 'Transmisión',
    'Lubricantes', 'Filtros', 'Carrocería', 'Otro',
];

/** Refacción del inventario. Las órdenes de servicio descuentan su stock. */
const refaccionSchema = new Schema(
    {
        codigo: {
            type: String,
            required: [true, 'El código es obligatorio'],
            unique: true,
            trim: true,
            uppercase: true,
            match: [/^[A-Z0-9-]{3,20}$/, 'Código inválido: usa de 3 a 20 letras, números o guiones'],
        },
        nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, maxlength: 100 },
        categoria: {
            type: String,
            required: [true, 'La categoría es obligatoria'],
            enum: { values: CATEGORIAS, message: 'Categoría no válida: {VALUE}' },
        },
        marca: { type: String, trim: true, set: vacioAUndefined, maxlength: 50 },
        precio: {
            type: Number,
            required: [true, 'El precio es obligatorio'],
            min: [0, 'El precio no puede ser negativo'],
        },
        stock: {
            type: Number,
            required: [true, 'El stock es obligatorio'],
            min: [0, 'El stock no puede ser negativo'],
            validate: entero('El stock'),
        },
        stockMinimo: {
            type: Number,
            default: 5,
            min: [0, 'El stock mínimo no puede ser negativo'],
            validate: entero('El stock mínimo'),
        },
        proveedor: { type: String, trim: true, set: vacioAUndefined, maxlength: 100 },
    },
    opcionesEsquema
);

/** Indica si la refacción está en o por debajo de su stock mínimo. */
refaccionSchema.virtual('bajoStock').get(function () {
    if (typeof this.stock !== 'number' || typeof this.stockMinimo !== 'number') return undefined;
    return this.stock <= this.stockMinimo;
});

const Refaccion = model('Refaccion', refaccionSchema, 'refacciones');
Refaccion.CATEGORIAS = CATEGORIAS;
module.exports = Refaccion;
