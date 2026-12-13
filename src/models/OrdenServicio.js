const { Schema, model } = require('mongoose');
const { vacioAUndefined, entero, conLetra, opcionesEsquema } = require('./comun');

const ESTADOS = ['Pendiente', 'En proceso', 'Terminada', 'Entregada', 'Cancelada'];
const PRIORIDADES = ['Baja', 'Media', 'Alta'];

/** Refacción usada dentro de una orden (subdocumento). */
const itemSchema = new Schema(
    {
        refaccion: { type: Schema.Types.ObjectId, ref: 'Refaccion', required: true },
        nombre: { type: String, trim: true }, // copia del nombre al momento de la orden
        cantidad: {
            type: Number,
            required: [true, 'La cantidad es obligatoria'],
            min: [1, 'La cantidad mínima es 1'],
            max: [10000, 'La cantidad máxima es 10,000'],
            validate: entero('La cantidad'),
        },
        precioUnitario: { type: Number, required: true, min: 0 },
    },
    { _id: false }
);

/**
 * Orden de servicio: relaciona Cliente, Vehículo, Mecánico y Refacciones.
 * El folio y los totales se calculan automáticamente.
 */
const ordenSchema = new Schema(
    {
        folio: { type: String, unique: true },
        cliente: { type: Schema.Types.ObjectId, ref: 'Cliente', required: [true, 'El cliente es obligatorio'] },
        vehiculo: { type: Schema.Types.ObjectId, ref: 'Vehiculo', required: [true, 'El vehículo es obligatorio'], index: true },
        mecanico: { type: Schema.Types.ObjectId, ref: 'Mecanico', required: [true, 'El mecánico es obligatorio'], index: true },
        descripcion: {
            type: String,
            required: [true, 'La descripción del servicio es obligatoria'],
            trim: true,
            minlength: [5, 'Describe el servicio con al menos 5 caracteres'],
            maxlength: 500,
            validate: conLetra('La descripción'),
        },
        diagnostico: { type: String, trim: true, set: vacioAUndefined, maxlength: 1000 },
        estado: {
            type: String,
            enum: { values: ESTADOS, message: 'Estado no válido: {VALUE}' },
            default: 'Pendiente',
            index: true,
        },
        prioridad: {
            type: String,
            enum: { values: PRIORIDADES, message: 'Prioridad no válida: {VALUE}' },
            default: 'Media',
        },
        refacciones: [itemSchema],
        manoObra: {
            type: Number, default: 0,
            min: [0, 'La mano de obra no puede ser negativa'],
            max: [1000000, 'La mano de obra máxima es $1,000,000'],
        },
        totalRefacciones: { type: Number, default: 0 },
        total: { type: Number, default: 0 },
        kilometraje: {
            type: Number,
            min: [0, 'El kilometraje no puede ser negativo'],
            max: [2000000, 'El kilometraje máximo es 2,000,000'],
            validate: entero('El kilometraje'),
        },
        fechaIngreso: { type: Date, default: Date.now },
        fechaEntrega: {
            type: Date,
            validate: {
                validator: function (v) {
                    return !v || !this.fechaIngreso || v >= new Date(new Date(this.fechaIngreso).toDateString());
                },
                message: 'La fecha de entrega no puede ser anterior a la de ingreso',
            },
        },
    },
    opcionesEsquema
);

const redondear = (n) => Math.round(n * 100) / 100;

function generarFolio() {
    const d = new Date();
    const fecha = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const aleatorio = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
    return `OS-${fecha}-${aleatorio}`;
}

// Antes de validar: genera folio y recalcula totales
ordenSchema.pre('validate', function () {
    if (!this.folio) this.folio = generarFolio();
    this.totalRefacciones = redondear(
        (this.refacciones || []).reduce((suma, r) => suma + (r.cantidad || 0) * (r.precioUnitario || 0), 0)
    );
    this.total = redondear(this.totalRefacciones + (this.manoObra || 0));
});

const OrdenServicio = model('OrdenServicio', ordenSchema, 'ordenes');
OrdenServicio.ESTADOS = ESTADOS;
OrdenServicio.PRIORIDADES = PRIORIDADES;
module.exports = OrdenServicio;
