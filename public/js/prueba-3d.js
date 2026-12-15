/* ==================================================================
   Ver el vehículo en 3D con Sketchfab.
   - SOLO_LOCAL = true  → solo aparece en localhost (en Vercel no).
     Cámbialo a false si quieres que también salga en Vercel.
   - No toca el backend ni la base de datos.
   - Para quitarlo: borra este archivo y la línea
       <script src="js/prueba-3d.js"></script>
     de vehiculos.html.
   ================================================================== */
(function () {
    const SOLO_LOCAL = false;
    const ES_LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
    if ((SOLO_LOCAL && !ES_LOCAL) || typeof iniciarCRUD !== 'function') return;

    const API = 'https://api.sketchfab.com/v3/search';

    const MAX_RESULTADOS = 6;
    // Palabras que suelen ser juguetes, caricaturas o piezas sueltas, no el carro real
    const DESCARTAR = /\b(lego|toy|juguete|keychain|llavero|cartoon|chibi|kart|wheel|rim|rin|llanta|engine|motor|interior|seat|asiento|logo|emblem|badge)\b/i;

    /** Quita acentos y pasa a minúsculas para comparar textos. */
    const normalizar = (t = '') => t.toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    /**
     * Califica qué tan parecido es un resultado al vehículo:
     * marca y modelo en el nombre pesan más, luego el año (exacto o cercano),
     * luego los tags, y al final la popularidad (likes) para desempatar.
     */
    function calificar(m, v) {
        const nombre = normalizar(m.name);
        const tags = (m.tags || []).map((t) => normalizar(t.name || t.slug)).join(' ');
        const marca = normalizar(v.marca);
        const palabrasModelo = normalizar(v.modelo).split(/\s+/).filter(Boolean);
        let puntos = 0;

        if (nombre.includes(marca)) puntos += 30;
        else if (tags.includes(marca)) puntos += 15;

        const enNombre = palabrasModelo.filter((p) => new RegExp(`\\b${p}\\b`).test(nombre)).length;
        puntos += palabrasModelo.length ? Math.round((enNombre / palabrasModelo.length) * 40) : 0;
        if (!enNombre && palabrasModelo.some((p) => tags.includes(p))) puntos += 10;

        // Año: exacto vale más; si el nombre trae otro año, entre más cerca mejor
        const anios = (m.name.match(/\b(19[5-9]\d|20[0-4]\d)\b/g) || []).map(Number);
        if (anios.includes(Number(v.anio))) puntos += 20;
        else if (anios.length) puntos += Math.max(0, 12 - 3 * Math.min(...anios.map((a) => Math.abs(a - v.anio))));

        if (DESCARTAR.test(m.name)) puntos -= 40;
        if (m.isDownloadable) puntos += 2;
        puntos += Math.min(8, Math.log10((m.likeCount || 0) + 1) * 3);
        return puntos;
    }

    /**
     * Busca con varios textos, de lo más exacto a lo más general
     * (marca + modelo + año → marca + modelo → modelo), junta los resultados
     * sin repetir y los ordena por calificación.
     */
    async function buscarModelos(v) {
        const consultas = [
            `${v.marca} ${v.modelo} ${v.anio}`,
            `${v.marca} ${v.modelo}`,
            `${v.modelo} car`,
        ];
        const vistos = new Map();
        for (const q of consultas) {
            const url = `${API}?type=models&count=24&categories=cars-vehicles&sort_by=-likeCount&q=${encodeURIComponent(q)}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Sketchfab respondió ${res.status}`);
            const datos = await res.json();
            for (const m of datos.results || []) if (!vistos.has(m.uid)) vistos.set(m.uid, m);
            // si ya hay varios que traen marca y modelo, no hace falta buscar más general
            const buenos = [...vistos.values()].filter((m) => calificar(m, v) >= 60).length;
            if (buenos >= MAX_RESULTADOS) break;
        }
        return [...vistos.values()]
            .map((m) => ({ ...m, puntos: calificar(m, v) }))
            .filter((m) => m.puntos > 0)
            .sort((a, b) => b.puntos - a.puntos)
            .slice(0, MAX_RESULTADOS);
    }

    const visor = (m) => `
        <iframe class="p3d-visor" title="${esc(m.name)}" allow="autoplay; fullscreen; xr-spatial-tracking"
            src="https://sketchfab.com/models/${m.uid}/embed?autostart=1&ui_infos=0&ui_watermark=0"></iframe>
        <p class="sub p3d-credito">Modelo <a href="${m.viewerUrl}" target="_blank" rel="noopener">${esc(m.name)}</a>
            de <a href="${m.user?.profileUrl || '#'}" target="_blank" rel="noopener">${esc(m.user?.displayName || 'autor desconocido')}</a>, en Sketchfab.</p>`;

    async function verEn3D(v) {
        const texto = `${v.marca} ${v.modelo} ${v.anio}`;
        await modal({
            titulo: `${v.marca} ${v.modelo} ${v.anio} en 3D (prueba)`,
            html: '<div class="p3d-zona"><p class="sub">Buscando en Sketchfab…</p></div>',
            alAbrir: async (d) => {
                d.classList.add('p3d-modal');
                const zona = d.querySelector('.p3d-zona');
                try {
                    const modelos = await buscarModelos(v);
                    if (!modelos.length) {
                        zona.innerHTML = `<p class="sub">No se encontró ningún modelo 3D para "${esc(texto)}".</p>`;
                        return;
                    }
                    const pintar = (i) => {
                        zona.innerHTML = visor(modelos[i]) + (modelos.length > 1 ? `
                            <div class="p3d-otros">${modelos.map((m, j) =>
                                `<button type="button" class="btn ${j === i ? 'primario' : 'fantasma'} chico" data-i="${j}" title="${esc(m.name)}">${j + 1}</button>`).join('')}
                                <span class="sub">Ordenados del más parecido al menos parecido. Si no es el carro correcto, prueba otro.</span></div>` : '');
                        zona.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => pintar(Number(b.dataset.i))));
                    };
                    pintar(0);
                } catch (e) {
                    zona.innerHTML = `<p class="sub">No se pudo consultar Sketchfab: ${esc(e.message)}</p>`;
                }
            },
        });
    }

    // Agrega el botón "Ver en 3D" a la pantalla de Vehículos sin modificar vehiculos.js
    const iniciarOriginal = iniciarCRUD;
    window.iniciarCRUD = function (cfg) {
        if (cfg && cfg.recurso === 'vehiculos') {
            cfg.acciones = [...(cfg.acciones || []), { texto: 'Ver en 3D', accion: verEn3D }];
        }
        return iniciarOriginal(cfg);
    };

    // Estilos propios de la prueba
    const estilo = document.createElement('style');
    estilo.textContent = `
        dialog.p3d-modal { width: min(920px, 95vw); }
        .p3d-visor { width: 100%; aspect-ratio: 16 / 9; border: 0; border-radius: 8px; background: #0e1012; border: 2px solid var(--acero); display: block; }
        .p3d-credito { margin: 8px 0 0; }
        .p3d-otros { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-top: 10px; }
    `;
    document.head.append(estilo);
})();
