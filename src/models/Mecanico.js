const { Schema, model } = require('mongoose');
const { vacioAUndefined, opcionesEsquema, REGEX_TELEFONO, REGEX_EMAIL } = require('./comun');

const ESPECIALIDADES = ['Motor', 'Frenos', 'Suspensión', 'Eléctrico', 'Transmisión', 'Diagnóstico', 'General'];

/** Mecánico del taller. Se le asignan órdenes de servicio. */
const mecanicoSchema = new Schema(
    {
        nombre: {
            type: String,
            required: [true, 'El nombre es obligatorio'],
            trim: true,
            minlength: [3, 'El nombre debe tener al menos 3 caracteres'],
            maxlength: 100,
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
        especialidad: {
            type: String,
            required: [true, 'La especialidad es obligatoria'],
            enum: { values: ESPECIALIDADES, message: 'Especialidad no válida: {VALUE}' },
        },
        activo: { type: Boolean, default: true },
        fechaIngreso: { type: Date, default: Date.now },
    },
    opcionesEsquema
);

mecanicoSchema.index(
    { email: 1 },
    { unique: true, partialFilterExpression: { email: { $type: 'string' } } }
);

const Mecanico = model('Mecanico', mecanicoSchema, 'mecanicos');
Mecanico.ESPECIALIDADES = ESPECIALIDADES;
module.exports = Mecanico;
