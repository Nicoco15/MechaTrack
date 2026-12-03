/**
 * Conexión a MongoDB Atlas usando la variable de entorno MONGO_URI.
 * La conexión se reutiliza entre peticiones (importante en Vercel, donde
 * cada invocación puede reutilizar el mismo proceso).
 */
const dns = require('dns');
const mongoose = require('mongoose');

// Opcional: si tu red falla al resolver "mongodb+srv" (error querySrv EBADRESP),
// define DNS_SERVERS=8.8.8.8,1.1.1.1 en tu .env
if (process.env.DNS_SERVERS) {
    dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

let conexionPendiente = null;

async function conectarDB() {
    if (mongoose.connection.readyState === 1) return mongoose.connection;

    if (!conexionPendiente) {
        if (!process.env.MONGO_URI) {
            throw new Error('Falta la variable de entorno MONGO_URI');
        }
        conexionPendiente = mongoose
            .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 })
            .then((m) => {
                console.log(`✅ Conectado a MongoDB (${m.connection.name})`);
                return m.connection;
            })
            .catch((err) => {
                conexionPendiente = null; // permite reintentar en la siguiente petición
                throw err;
            });
    }
    return conexionPendiente;
}

module.exports = conectarDB;
