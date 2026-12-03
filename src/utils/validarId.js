const mongoose = require('mongoose');

/** Middleware: responde 400 si el :id de la URL no es un ObjectId válido. */
module.exports = function validarId(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ msg: `El ID "${req.params.id}" no es válido` });
    }
    next();
};
