const { Schema, model } = require('mongoose');
const bcrypt = require('bcryptjs');
const { opcionesEsquema, REGEX_NOMBRE } = require('./comun');

/** Usuario que puede entrar al sistema. La contraseña se guarda cifrada con bcrypt. */
const usuarioSchema = new Schema(
    {
        nombre: {
            type: String,
            required: [true, 'El nombre es obligatorio'],
            trim: true,
            minlength: [3, 'El nombre debe tener al menos 3 caracteres'],
            maxlength: 80,
            match: [REGEX_NOMBRE, 'El nombre solo puede llevar letras y espacios'],
        },
        usuario: {
            type: String,
            required: [true, 'El usuario es obligatorio'],
            unique: true,
            trim: true,
            lowercase: true,
            match: [/^[a-z0-9._-]{3,30}$/, 'El usuario debe tener de 3 a 30 letras, números, puntos o guiones'],
        },
        password: {
            type: String,
            required: [true, 'La contraseña es obligatoria'],
            minlength: [6, 'La contraseña debe tener al menos 6 caracteres'],
            maxlength: [72, 'La contraseña no puede pasar de 72 caracteres'],
            select: false, // nunca se manda en las consultas
        },
    },
    opcionesEsquema
);

// Antes de guardar: si la contraseña cambió, se cifra
usuarioSchema.pre('save', async function () {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 10);
});

/** Compara la contraseña escrita con la cifrada. */
usuarioSchema.methods.compararPassword = function (texto) {
    return bcrypt.compare(texto, this.password);
};

module.exports = model('Usuario', usuarioSchema, 'usuarios');
