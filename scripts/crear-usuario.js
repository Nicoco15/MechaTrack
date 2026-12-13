/**
 * Crea un usuario para entrar al sistema.
 *   npm run usuario -- "Nombre Completo" usuario contraseña
 * Ejemplo:
 *   npm run usuario -- "Nicolás Cisneros" nicolas miClave123
 */
require('dotenv').config();
const mongoose = require('mongoose');
const conectarDB = require('../src/config/db');
const Usuario = require('../src/models/Usuario');

async function main() {
    const [nombre, usuario, password] = process.argv.slice(2);
    if (!nombre || !usuario || !password) {
        console.log('Uso: npm run usuario -- "Nombre Completo" usuario contraseña');
        process.exitCode = 1;
        return;
    }
    await conectarDB();
    const nuevo = await Usuario.create({ nombre, usuario, password });
    console.log(`✅ Usuario "${nuevo.usuario}" creado para ${nuevo.nombre}`);
}

main()
    .catch((e) => {
        console.error('❌ No se pudo crear el usuario:', e.code === 11000 ? 'ese usuario ya existe' : e.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
