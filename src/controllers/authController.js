const Usuario = require('../models/Usuario');
const { manejarError } = require('../utils/errores');
const { crearToken, claveSecreta } = require('../utils/auth');

/** POST /api/auth/login   body: { usuario, password } */
exports.login = async (req, res) => {
    try {
        const { usuario, password } = req.body || {};
        if (!usuario || !password) {
            return res.status(400).json({ msg: 'Escribe tu usuario y tu contraseña' });
        }
        if (!claveSecreta()) return res.status(500).json({ msg: 'Falta la variable de entorno JWT_SECRET' });

        // .select('+password') porque en el esquema la contraseña está oculta
        const encontrado = await Usuario.findOne({ usuario: String(usuario).toLowerCase().trim() }).select('+password');
        if (!encontrado || !(await encontrado.compararPassword(String(password)))) {
            return res.status(401).json({ msg: 'Usuario o contraseña incorrectos' });
        }
        res.status(200).json({
            token: crearToken(encontrado),
            usuario: { _id: encontrado._id, nombre: encontrado.nombre, usuario: encontrado.usuario },
        });
    } catch (e) {
        manejarError(res, e, 'Error al iniciar sesión');
    }
};

/** GET /api/auth/yo   → datos del usuario que tiene la sesión abierta */
exports.yo = async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.usuario.id);
        if (!usuario) return res.status(401).json({ msg: 'El usuario ya no existe' });
        res.status(200).json(usuario);
    } catch (e) {
        manejarError(res, e, 'Error al obtener el usuario');
    }
};
