/**
 * Punto de entrada de MechaTrack.
 * - En local: conecta a MongoDB y levanta el servidor en el puerto indicado.
 * - En Vercel: solo exporta la app (Vercel se encarga de recibir las peticiones).
 */
require('dotenv').config();

const app = require('./src/app');
const conectarDB = require('./src/config/db');

const PORT = process.env.PORT || 3000;

if (require.main === module) {
    conectarDB()
        .then(() => {
            app.listen(PORT, () => {
                console.log(`🔧 MechaTrack escuchando en http://localhost:${PORT}`);
            });
        })
        .catch((err) => {
            console.error('❌ No se pudo conectar a MongoDB:', err.message);
            process.exit(1);
        });
}

module.exports = app;
