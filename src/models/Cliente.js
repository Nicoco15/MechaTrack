const { Schema, model } = require('mongoose');
const { vacioAUndefined, opcionesEsquema, REGEX_TELEFONO, REGEX_EMAIL, REGEX_NOMBRE } = require('./comun');

/** Cliente del taller. Un cliente puede tener varios vehículos. */
const clienteSchema = new Schema(
    {
        nombre: {
            type: String,
            required: [true, 'El nombre es obligatorio'],
            trim: true,
            minlength: [3, 'El nombre debe tener al menos 3 caracteres'],
            maxlength: [100, 'El nombre no puede pasar de 100 caracteres'],
            match: [REGEX_NOMBRE, 'El nombre solo puede llevar letras y espacios'],
        },
        telefono: {
            type: String,
            required: [true, 'El teléfono es obligatorio'],
            trim: true,
            match: [REGEX_TELEFONO, 'El teléfono debe tener 10 dígitos'],
        },
        email: {
            type: String,
            trim: true,
            lowercase: true,
            set: vacioAUndefined,
            match: [REGEX_EMAIL, 'El correo no es válido'],
        },
        direccion: { type: String, trim: true, set: vacioAUndefined, maxlength: 200 },
        rfc: {
            type: String,
            trim: true,
            uppercase: true,
            set: vacioAUndefined,
            match: [/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/, 'El RFC no tiene un formato válido'],
        },
    },
    opcionesEsquema
);

// Correo único solo cuando existe
clienteSchema.index(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
);

module.exports = model('Cliente', clienteSchema, 'clientes');
