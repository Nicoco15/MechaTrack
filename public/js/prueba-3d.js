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

    /** Busca modelos en Sketchfab; primero en la categoría de autos y, si no hay, en todo el catálogo. */
    async function buscarModelos(texto) {
        const intentos = [
            `${API}?type=models&count=6&categories=cars-vehicles&q=${encodeURIComponent(texto)}`,
            `${API}?type=models&count=6&q=${encodeURIComponent(texto + ' car')}`,
        ];
        for (const url of intentos) {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Sketchfab respondió ${res.status}`);
            const datos = await res.json();
            if (datos.results && datos.results.length) return datos.results;
        }
        return [];
    }

    const visor = (m) => `
        <iframe class="p3d-visor" title="${esc(m.name)}" allow="autoplay; fullscreen; xr-spatial-tracking"
            src="https://sketchfab.com/models/${m.uid}/embed?autostart=1&ui_infos=0&ui_watermark=0"></iframe>
        <p class="sub p3d-credito">Modelo <a href="${m.viewerUrl}" target="_blank" rel="noopener">${esc(m.name)}</a>
            de <a href="${m.user?.profileUrl || '#'}" target="_blank" rel="noopener">${esc(m.user?.displayName || 'autor desconocido')}</a>, en Sketchfab.</p>`;

    async function verEn3D(v) {
        const texto = `${v.marca} ${v.modelo}`;
        await modal({
            titulo: `${v.marca} ${v.modelo} ${v.anio} en 3D (prueba)`,
            html: '<div class="p3d-zona"><p class="sub">Buscando en Sketchfab…</p></div>',
            alAbrir: async (d) => {
                d.classList.add('p3d-modal');
                const zona = d.querySelector('.p3d-zona');
                try {
                    const modelos = await buscarModelos(texto);
                    if (!modelos.length) {
                        zona.innerHTML = `<p class="sub">No se encontró ningún modelo 3D para "${esc(texto)}".</p>`;
                        return;
                    }
                    const pintar = (i) => {
                        zona.innerHTML = visor(modelos[i]) + (modelos.length > 1 ? `
                            <div class="p3d-otros">${modelos.map((m, j) =>
                                `<button type="button" class="btn ${j === i ? 'primario' : 'fantasma'} chico" data-i="${j}">${j + 1}</button>`).join('')}
                                <span class="sub">Si no es el carro correcto, prueba otro resultado.</span></div>` : '');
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
