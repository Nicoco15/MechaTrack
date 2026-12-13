const Usuario = require('../models/Usuario');
const { manejarError, ErrorHttp } = require('../utils/errores');
const { responderLista, regexBusqueda, elegir } = require('../utils/consulta');

const CAMPOS = ['nombre', 'usuario', 'password'];

/** Si la contraseña viene vacía (al editar), no se cambia. */
function quitarPasswordVacio(datos) {
    if (datos.password === '' || datos.password === null) delete datos.password;
    return datos;
}

/** GET /api/usuarios?buscar=&ordenar=  (nunca regresa la contraseña) */
exports.listar = async (req, res) => {
    try {
        const filtro = {};
        if (req.query.buscar) {
            const r = regexBusqueda(req.query.buscar);
            filtro.$or = [{ nombre: r }, { usuario: r }];
        }
        await responderLista(res, Usuario, filtro, req.query, { ordenPorDefecto: 'nombre' });
    } catch (e) {
        manejarError(res, e, 'Error al obtener los usuarios');
    }
};

/** GET /api/usuarios/:id */
exports.obtener = async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) return res.status(404).json({ msg: 'Usuario no encontrado' });
        res.status(200).json(usuario);
    } catch (e) {
        manejarError(res, e, 'Error al obtener el usuario');
    }
};

/** POST /api/usuarios   { nombre, usuario, password } */
exports.crear = async (req, res) => {
    try {
        const nuevo = await new Usuario(elegir(req.body, CAMPOS)).save(); // el pre('save') cifra la contraseña
        const usuario = nuevo.toJSON();
        delete usuario.password;
        res.status(201).json(usuario);
    } catch (e) {
        manejarError(res, e, 'Error al crear el usuario');
    }
};

/** PUT /api/usuarios/:id   (si "password" viene vacío, se deja la contraseña anterior) */
exports.actualizar = async (req, res) => {
    try {
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) return res.status(404).json({ msg: 'Usuario no encontrado' });
        usuario.set(quitarPasswordVacio(elegir(req.body, CAMPOS)));
        await usuario.save(); // si cambió la contraseña, el pre('save') la vuelve a cifrar
        const datos = usuario.toJSON();
        delete datos.password;
        res.status(200).json(datos);
    } catch (e) {
        manejarError(res, e, 'Error al actualizar el usuario');
    }
};

/** DELETE /api/usuarios/:id   (no puedes borrar tu propia cuenta ni la última que queda) */
exports.eliminar = async (req, res) => {
    try {
        if (String(req.params.id) === String(req.usuario.id)) {
            throw new ErrorHttp(409, 'No puedes eliminar tu propia cuenta mientras tienes la sesión abierta');
        }
        if ((await Usuario.countDocuments()) <= 1) {
            throw new ErrorHttp(409, 'No se puede eliminar el último usuario: nadie podría entrar al sistema');
        }
        const usuario = await Usuario.findById(req.params.id);
        if (!usuario) return res.status(404).json({ msg: 'Usuario no encontrado' });
        await usuario.deleteOne();
        res.status(200).json({ msg: 'Usuario eliminado correctamente', eliminado: usuario });
    } catch (e) {
        manejarError(res, e, 'Error al eliminar el usuario');
    }
};
