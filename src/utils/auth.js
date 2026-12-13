/**
 * Utilidades de inicio de sesión con JWT (JSON Web Token).
 * El token se manda en cada petición con el encabezado:
 *     Authorization: Bearer <token>
 */
const jwt = require('jsonwebtoken');

/** Clave para firmar los tokens. En Vercel es obligatorio definir JWT_SECRET. */
function claveSecreta() {
    if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
    if (process.env.VERCEL) return null;
    return 'clave-local-solo-para-desarrollo';
}

/** Crea un token que dura 8 horas (un turno de taller). */
function crearToken(usuario) {
    return jwt.sign({ id: usuario._id, nombre: usuario.nombre, usuario: usuario.usuario }, claveSecreta(), { expiresIn: '8h' });
}

/** Middleware: deja pasar solo si la petición trae un token válido. */
function requiereSesion(req, res, next) {
    const clave = claveSecreta();
    if (!clave) return res.status(500).json({ msg: 'Falta la variable de entorno JWT_SECRET' });

    const encabezado = req.headers.authorization || '';
    const [tipo, token] = encabezado.split(' ');
    if (tipo !== 'Bearer' || !token) {
        return res.status(401).json({ msg: 'Inicia sesión para continuar' });
    }
    try {
        req.usuario = jwt.verify(token, clave);
        next();
    } catch {
        res.status(401).json({ msg: 'Tu sesión expiró, vuelve a iniciar sesión' });
    }
}

module.exports = { crearToken, requiereSesion, claveSecreta };
