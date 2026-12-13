const { Schema, model } = require('mongoose');
const { vacioAUndefined, entero, conLetra, opcionesEsquema, REGEX_MARCA, REGEX_SOLO_LETRAS } = require('./comun');

const ANIO_MAX = new Date().getFullYear() + 1;

/** Vehículo de un cliente (relación N:1 con Cliente). */
const vehiculoSchema = new Schema(
    {
        cliente: {
            type: Schema.Types.ObjectId,
            ref: 'Cliente',
            required: [true, 'El cliente es obligatorio'],
            index: true,
        },
        marca: {
            type: String, required: [true, 'La marca es obligatoria'], trim: true,
            minlength: [2, 'La marca debe tener al menos 2 caracteres'], maxlength: 50,
            match: [REGEX_MARCA, 'La marca solo puede llevar letras, números, espacios y guiones'],
            validate: conLetra('La marca'),
        },
        modelo: {
            type: String, required: [true, 'El modelo es obligatorio'], trim: true,
            minlength: [1, 'El modelo es obligatorio'], maxlength: 50,
            match: [REGEX_MARCA, 'El modelo solo puede llevar letras, números, espacios y guiones'],
        },
        anio: {
            type: Number,
            required: [true, 'El año es obligatorio'],
            min: [1950, 'El año mínimo es 1950'],
            max: [ANIO_MAX, `El año máximo es ${ANIO_MAX}`],
            validate: entero('El año'),
        },
        placas: {
            type: String,
            required: [true, 'Las placas son obligatorias'],
            unique: true,
            trim: true,
            uppercase: true,
            match: [/^[A-Z0-9-]{5,10}$/, 'Placas inválidas: usa de 5 a 10 letras, números o guiones'],
        },
        color: {
            type: String, trim: true, set: vacioAUndefined, maxlength: 30,
            match: [REGEX_SOLO_LETRAS, 'El color solo puede llevar letras'],
        },
        kilometraje: {
            type: Number,
            default: 0,
            min: [0, 'El kilometraje no puede ser negativo'],
            max: [2000000, 'El kilometraje máximo es 2,000,000'],
            validate: entero('El kilometraje'),
        },
        vin: {
            type: String,
            trim: true,
            uppercase: true,
            set: vacioAUndefined,
            match: [/^[A-HJ-NPR-Z0-9]{17}$/, 'El VIN debe tener 17 caracteres (sin I, O ni Q)'],
        },
    },
    opcionesEsquema
);

module.exports = model('Vehiculo', vehiculoSchema, 'vehiculos');
