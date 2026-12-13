/* ==========================================================
   MechaTrack – utilidades compartidas del frontend
   (cliente de la API, notificaciones, modales, formato)
   ========================================================== */

const API_BASE = '/api';

// ---------------------------------------------------------------- Sesión
const CLAVE_SESION = 'mechatrack_sesion';
const ES_LOGIN = location.pathname.endsWith('/login.html');

function leerSesion() {
    try { return JSON.parse(localStorage.getItem(CLAVE_SESION)) || null; } catch { return null; }
}
function guardarSesion(sesion) {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}
/** Borra la sesión y manda a la pantalla de entrada (regresando aquí después). */
function cerrarSesion() {
    localStorage.removeItem(CLAVE_SESION);
    const volver = encodeURIComponent(location.pathname.split('/').pop() + location.search + location.hash);
    location.replace(`login.html?volver=${volver}`);
}
// Sin sesión no se puede ver ninguna pantalla (excepto la de entrada)
if (!ES_LOGIN && !leerSesion()?.token) cerrarSesion();

/**
 * Llama a la API y devuelve el JSON. Si la respuesta no es 2xx lanza un Error
 * con el mensaje del servidor y la lista de errores por campo (si la hay).
 */
async function api(ruta, { method = 'GET', body } = {}) {
    let res;
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = leerSesion()?.token;
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
        res = await fetch(API_BASE + ruta, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw Object.assign(new Error('No hay conexión con el servidor'), { status: 0, errores: [] });
    }
    const texto = await res.text();
    let datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch { datos = { msg: texto }; }
    if (res.status === 401 && !ES_LOGIN) {
        cerrarSesion();
        throw Object.assign(new Error(datos?.msg || 'Inicia sesión'), { status: 401, errores: [] });
    }
    if (!res.ok) {
        const err = new Error(datos?.msg || `Error ${res.status}`);
        err.status = res.status;
        err.errores = datos?.errores || [];
        throw err;
    }
    return datos;
}

/** Arma una query string ignorando valores vacíos. */
function qs(params) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== '' && v !== undefined && v !== null) p.set(k, v);
    const s = p.toString();
    return s ? `?${s}` : '';
}

/** Escapa texto para insertarlo en HTML. */
function esc(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const fmtMoneda = (n) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(n) || 0);
const fmtNumero = (n) => new Intl.NumberFormat('es-MX').format(Number(n) || 0);
const fmtFecha = (f) => (f ? new Date(f).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');

const COLOR_ESTADO = {
    'Pendiente': 'amarillo', 'En proceso': 'azul', 'Terminada': 'verde', 'Entregada': 'gris', 'Cancelada': 'rojo',
};
const COLOR_PRIORIDAD = { 'Baja': 'gris', 'Media': 'azul', 'Alta': 'naranja' };
const badge = (texto, color = 'gris') => `<span class="badge ${color}">${esc(texto)}</span>`;
const placa = (texto) => `<span class="placa">${esc(texto)}</span>`;

/**
 * Controla un cajón lateral (formulario que se desliza desde la derecha).
 * Espera el marcado: <div class="velo" hidden></div><aside class="cajon">…[data-cerrar]…</aside>
 */
function controlCajon(cajon) {
    const velo = cajon.previousElementSibling;
    let focoPrevio = null;
    cajon.inert = true;
    const abierto = () => cajon.classList.contains('abierto');
    function abrir() {
        focoPrevio = document.activeElement;
        velo.hidden = false;
        cajon.inert = false;
        requestAnimationFrame(() => { velo.classList.add('visible'); cajon.classList.add('abierto'); });
        setTimeout(() => cajon.querySelector('input:not([type=checkbox]), select, textarea')?.focus(), 120);
    }
    function cerrar() {
        if (!abierto()) return;
        cajon.classList.remove('abierto');
        velo.classList.remove('visible');
        cajon.inert = true;
        setTimeout(() => { velo.hidden = true; }, 220);
        focoPrevio?.focus?.();
    }
    velo.addEventListener('click', cerrar);
    cajon.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', cerrar));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && abierto() && !document.querySelector('dialog[open]')) cerrar();
    });
    return { abrir, cerrar, abierto };
}

// ---------------------------------------------------------------- Toasts
function toast(mensaje, tipo = 'info') {
    let cont = document.getElementById('toasts');
    if (!cont) {
        cont = document.createElement('div');
        cont.id = 'toasts';
        cont.setAttribute('aria-live', 'polite');
        document.body.append(cont);
    }
    const icono = { exito: '✓', error: '✕', info: 'i' }[tipo] || 'i';
    const el = document.createElement('div');
    el.className = `toast ${tipo}`;
    el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span class="icono">${icono}</span><div>${esc(mensaje)}</div>`;
    cont.append(el);
    setTimeout(() => {
        el.classList.add('saliendo');
        setTimeout(() => el.remove(), 250);
    }, tipo === 'error' ? 5500 : 3500);
}

// ---------------------------------------------------------------- Modales
/** Modal genérico. `botones`: [{texto, clase, valor}] → resuelve con el valor elegido. */
function modal({ titulo, html, botones = [{ texto: 'Cerrar', clase: 'secundario', valor: null }], alAbrir }) {
    return new Promise((resolve) => {
        const d = document.createElement('dialog');
        d.innerHTML = `
            <form method="dialog">
                <div class="modal-cuerpo"><h3>${esc(titulo)}</h3>${html}</div>
                <div class="modal-pie">
                    ${botones.map((b, i) => `<button class="btn ${b.clase || 'secundario'}" value="${i}">${esc(b.texto)}</button>`).join('')}
                </div>
            </form>`;
        document.body.append(d);
        d.addEventListener('close', () => {
            const i = d.returnValue;
            const boton = botones[Number(i)];
            resolve(boton ? (typeof boton.valor === 'function' ? boton.valor(d) : boton.valor) : null);
            d.remove();
        });
        // Enter dentro de un input = botón principal (el último)
        d.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target.matches('input')) {
                e.preventDefault();
                d.querySelector('.modal-pie button:last-child').click();
            }
        });
        d.showModal();
        if (alAbrir) alAbrir(d);
    });
}

/** Confirmación (sí / no). */
function confirmar(mensaje, textoSi = 'Eliminar') {
    return modal({
        titulo: textoSi === 'Eliminar' ? 'Antes de eliminar' : 'Confirma el cambio',
        html: `<p>${esc(mensaje)}</p>`,
        botones: [
            { texto: 'Cancelar', clase: 'secundario', valor: false },
            { texto: textoSi, clase: 'peligro', valor: true },
        ],
    });
}

// ---------------------------------------------------------------- Navegación
const ICONOS = {
    inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    ordenes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
    clientes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.8c1.8.7 3 2.5 3.5 5.2"/></svg>',
    vehiculos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 13l2-5.5A2 2 0 016.9 6h10.2a2 2 0 011.9 1.5L21 13v5h-2.5M5.5 18H3v-5h18"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/></svg>',
    mecanicos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a4 4 0 00-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 005.2-5.4l-2.6 2.6-2.5-.6-.6-2.5z"/></svg>',
    refacciones: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
    usuarios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 16.5c.6-1.6 1.9-2.5 3.5-2.5s2.9.9 3.5 2.5M15 10h3M15 13.5h3"/></svg>',
    mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>',
    cerrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    editar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    borrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    persona: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
    tablero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/></svg>',
    lista: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
};

/** Reglas de captura que comparten los formularios. */
const SOLO = {
    nombre: /[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .\-]/g,       // nombres de personas
    digitos: /\D/g,                                  // teléfonos
    placas: /[^A-Za-z0-9\-]/g,                       // placas, códigos
    marca: /[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .&\-]/g,       // marcas y modelos
    letras: /[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g,              // colores
    rfc: /[^A-Za-zÑñ&0-9]/g,
    vin: /[^A-HJ-NPR-Za-hj-npr-z0-9]/g,
    usuario: /[^a-z0-9._\-]/g,
};
const PATRON_NOMBRE = "[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .\\-]+";
const MSJ_NOMBRE = 'Solo letras y espacios (mínimo 3)';
const hoyISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const iniciales = (nombre = '') => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

function renderLateral() {
    const aside = document.getElementById('lateral');
    if (!aside) return;
    const pagina = location.pathname.split('/').pop() || 'index.html';
    const enlaces = [
        ['index.html', 'Inicio', 'inicio'],
        ['ordenes.html', 'Órdenes de servicio', 'ordenes'],
        ['clientes.html', 'Clientes', 'clientes'],
        ['vehiculos.html', 'Vehículos', 'vehiculos'],
        ['mecanicos.html', 'Mecánicos', 'mecanicos'],
        ['refacciones.html', 'Refacciones', 'refacciones'],
        ['usuarios.html', 'Usuarios', 'usuarios'],
    ];
    const usuario = leerSesion()?.usuario;
    aside.className = 'rail';
    aside.innerHTML = `
        <a class="marca" href="index.html" aria-label="MechaTrack, ir al inicio">
            <span class="sello">${ICONOS.mecanicos}</span>
            <div><strong>MechaTrack</strong><small>Gestor de taller mecánico</small></div>
        </a>
        <nav class="nav" aria-label="Secciones">
            ${enlaces.map(([href, texto, ic]) => `
                <a href="${href}" class="${pagina === href ? 'activo' : ''}" ${pagina === href ? 'aria-current="page"' : ''}>${ICONOS[ic]}<span>${texto}</span></a>`).join('')}
        </nav>
        <div class="sesion">
            <span class="gafete" aria-hidden="true">${esc(iniciales(usuario?.nombre))}</span>
            <div class="quien"><strong>${esc(usuario?.nombre || 'Usuario')}</strong><span>@${esc(usuario?.usuario || '')}</span></div>
            <button type="button" id="btn-salir">Salir</button>
        </div>
        <div class="estado-api"><span class="punto" id="punto-api"></span><span id="texto-api">Conectando…</span></div>`;
    document.getElementById('btn-salir').addEventListener('click', cerrarSesion);

    api('/').then(() => {
        document.getElementById('punto-api').classList.add('ok');
        document.getElementById('texto-api').textContent = 'Conectado a la base de datos';
    }).catch((e) => {
        document.getElementById('punto-api').classList.add('mal');
        document.getElementById('texto-api').textContent = 'Sin conexión con la API';
        toast(e.message, 'error');
    });
}

/** Catálogos (enums) cacheados. */
let _catalogos = null;
async function catalogos() {
    if (!_catalogos) _catalogos = await api('/catalogos');
    return _catalogos;
}

document.addEventListener('DOMContentLoaded', renderLateral);

/* ==========================================================
   Filtros de captura: no dejan escribir caracteres que no van
   ========================================================== */

/** Quita lo que no está permitido mientras se escribe (c.quitar = RegExp global) y aplica mayúsculas/minúsculas. */
function filtrarEntrada(el, c) {
    if (typeof el.value !== 'string' || el.type === 'number') return;
    let v = el.value;
    if (c.mayusculas) v = v.toUpperCase();
    if (c.minusculas) v = v.toLowerCase();
    if (c.quitar) v = v.replace(c.quitar, '');
    if (c.sinEspaciosDobles !== false && el.tagName !== 'TEXTAREA') v = v.replace(/\s{2,}/g, ' ').replace(/^\s+/, '');
    if (v !== el.value) {
        const pos = el.selectionStart - (el.value.length - v.length);
        el.value = v;
        try { el.setSelectionRange(pos, pos); } catch { /* algunos tipos no lo permiten */ }
    }
}

/** En campos numéricos bloquea e, E, +, - y el punto cuando solo se aceptan enteros. */
function bloquearTeclasNumero(el, c) {
    const entero = String(c.attrs?.step ?? el.step ?? '1') === '1';
    el.addEventListener('keydown', (e) => {
        if (['e', 'E', '+', '-'].includes(e.key) || (entero && ['.', ','].includes(e.key))) e.preventDefault();
    });
    el.addEventListener('paste', (e) => {
        const texto = (e.clipboardData || window.clipboardData).getData('text');
        if (!(entero ? /^\d+$/ : /^\d+([.,]\d{1,2})?$/).test(texto.trim())) e.preventDefault();
    });
    el.addEventListener('wheel', () => el.blur()); // evita cambiar el número sin querer con la rueda del mouse
}
