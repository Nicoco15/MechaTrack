/* ==========================================================
   MechaTrack – motor genérico de pantallas CRUD
   Cada pantalla (clientes, vehículos, mecánicos, refacciones)
   solo define su configuración: campos, columnas y filtros.
   ========================================================== */

/**
 * @param {object} cfg
 *  recurso      'clientes'
 *  titulo       'Clientes'
 *  descripcion  texto debajo del título
 *  singular     'Cliente'   genero 'o' | 'a'
 *  campos       [{ name, label, type, required, opciones, cargarOpciones, attrs, completo, ayuda, defecto }]
 *  columnas     [{ titulo, render(item) }]
 *  filtros      [{ name, tipo:'buscar'|'select', placeholder, opciones, cargarOpciones }]
 *  orden        [{ value, label }]
 *  nombreItem   (item) => texto para confirmaciones
 *  acciones     [{ texto, accion(item, recargar) }]  acciones extra por fila
 */
async function iniciarCRUD(cfg) {
    const g = cfg.genero || 'o';
    const app = document.getElementById('app');
    app.innerHTML = `
        <header class="cabecera">
            <div><h1>${esc(cfg.titulo)}</h1><p>${esc(cfg.descripcion || '')}</p></div>
            <div class="acciones-cabecera">
                <button class="btn primario" id="btn-nuevo">${ICONOS.mas} Nuev${g} ${esc(cfg.singular.toLowerCase())}</button>
            </div>
        </header>
        <section class="hoja">
            <div class="barra-herramientas" id="filtros"></div>
            <div class="tabla-wrap">
                <table>
                    <thead><tr>${cfg.columnas.map((c) => `<th scope="col">${esc(c.titulo)}</th>`).join('')}<th><span hidden>Acciones</span></th></tr></thead>
                    <tbody id="tbody"></tbody>
                </table>
            </div>
        </section>

        <div class="velo" hidden></div>
        <aside class="cajon" id="cajon" role="dialog" aria-modal="true" aria-labelledby="form-titulo">
            <div class="cajon-cabeza">
                <div><h2 id="form-titulo">Nuev${g} ${esc(cfg.singular.toLowerCase())}</h2><div class="sub" id="form-sub"></div></div>
                <button type="button" class="btn fantasma icono" data-cerrar aria-label="Cerrar">${ICONOS.cerrar}</button>
            </div>
            <form id="formulario" novalidate class="cajon-cuerpo"><div class="campos"></div></form>
            <div class="cajon-pie">
                <button type="button" class="btn fantasma izq" id="btn-limpiar">Limpiar</button>
                <button type="button" class="btn secundario" data-cerrar>Cancelar</button>
                <button type="submit" form="formulario" class="btn primario" id="btn-guardar">Guardar</button>
            </div>
        </aside>`;

    const form = document.getElementById('formulario');
    const tbody = document.getElementById('tbody');
    const btnGuardar = document.getElementById('btn-guardar');
    const tituloForm = document.getElementById('form-titulo');
    const subForm = document.getElementById('form-sub');
    const cajon = controlCajon(document.getElementById('cajon'));
    const totalCols = cfg.columnas.length + 1;
    let editandoId = null;
    let items = [];

    // ------------------------------------------------ Construir formulario
    const contCampos = form.querySelector('.campos');
    for (const c of cfg.campos) contCampos.append(crearCampo(c));
    await cargarOpcionesFormulario();

    function crearCampo(c) {
        const div = document.createElement('div');
        div.className = `campo${c.completo ? ' completo' : ''}${c.type === 'checkbox' ? ' check' : ''}`;
        div.dataset.campo = c.name;
        const id = `campo-${c.name}`;
        let control;
        if (c.type === 'select') {
            control = `<select id="${id}" name="${c.name}" ${c.required ? 'required' : ''}></select>`;
        } else if (c.type === 'textarea') {
            control = `<textarea id="${id}" name="${c.name}" ${c.required ? 'required' : ''}></textarea>`;
        } else {
            control = `<input id="${id}" name="${c.name}" type="${c.type || 'text'}" ${c.required ? 'required' : ''}>`;
        }
        const label = `<label for="${id}">${esc(c.label)}${c.required ? ' <span class="req">*</span>' : ''}</label>`;
        div.innerHTML = c.type === 'checkbox'
            ? `${control}${label}`
            : `${label}${control}${c.ayuda ? `<span class="ayuda">${esc(c.ayuda)}</span>` : ''}<span class="error-campo"></span>`;
        const el = div.querySelector('input, select, textarea');
        for (const [k, v] of Object.entries(c.attrs || {})) el.setAttribute(k, v);
        if (c.defecto !== undefined) {
            if (c.type === 'checkbox') el.checked = c.defecto; else el.value = c.defecto;
        }
        el.addEventListener('input', () => { filtrarEntrada(el, c); limpiarError(c.name); });
        if (c.type === 'number') bloquearTeclasNumero(el, c);
        el.addEventListener('change', () => limpiarError(c.name));
        return div;
    }

    async function opcionesDe(def) {
        let ops = def.opciones || [];
        if (def.cargarOpciones) ops = await def.cargarOpciones();
        return ops.map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
    }

    async function cargarOpcionesFormulario() {
        for (const c of cfg.campos.filter((x) => x.type === 'select')) {
            const sel = form.elements[c.name];
            const previo = sel.value;
            try {
                const ops = await opcionesDe(c);
                sel.innerHTML = `<option value="">${esc(c.placeholder || 'Selecciona…')}</option>` +
                    ops.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
                if (previo) sel.value = previo;
                else if (c.defecto !== undefined) sel.value = c.defecto;
            } catch (e) {
                toast(`No se pudieron cargar las opciones de "${c.label}": ${e.message}`, 'error');
            }
        }
    }

    // ------------------------------------------------ Filtros
    const contFiltros = document.getElementById('filtros');
    for (const f of cfg.filtros || []) {
        if (f.tipo === 'buscar') {
            contFiltros.insertAdjacentHTML('beforeend',
                `<input type="search" class="buscar" data-filtro="${f.name}" placeholder="${esc(f.placeholder || 'Buscar…')}" aria-label="Buscar">`);
        } else {
            const ops = await opcionesDe(f).catch(() => []);
            contFiltros.insertAdjacentHTML('beforeend',
                `<select data-filtro="${f.name}" aria-label="${esc(f.placeholder)}">
                    <option value="">${esc(f.placeholder)}</option>
                    ${ops.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}
                </select>`);
        }
    }
    if (cfg.orden?.length) {
        contFiltros.insertAdjacentHTML('beforeend',
            `<select data-filtro="ordenar" aria-label="Ordenar">
                ${cfg.orden.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}
            </select>`);
    }
    contFiltros.insertAdjacentHTML('beforeend', '<span class="contador" id="contador" aria-live="polite">—</span>');
    let temporizador;
    contFiltros.addEventListener('input', (e) => {
        clearTimeout(temporizador);
        temporizador = setTimeout(cargar, e.target.type === 'search' ? 300 : 0);
    });

    function leerFiltros() {
        const p = { ...(cfg.parametrosFijos || {}) };
        contFiltros.querySelectorAll('[data-filtro]').forEach((el) => { p[el.dataset.filtro] = el.value.trim(); });
        return p;
    }

    // ------------------------------------------------ Tabla
    async function cargar() {
        tbody.innerHTML = `<tr><td colspan="${totalCols}" class="celda-msg">Cargando…</td></tr>`;
        try {
            items = await api(`/${cfg.recurso}${qs(leerFiltros())}`);
            pintar();
        } catch (e) {
            tbody.innerHTML = `<tr><td colspan="${totalCols}" class="celda-msg">No se pudo cargar la información: ${esc(e.message)}</td></tr>`;
            toast(e.message, 'error');
        }
    }

    function pintar() {
        document.getElementById('contador').innerHTML = `<b>${items.length}</b> registro${items.length === 1 ? '' : 's'}`;
        if (!items.length) {
            tbody.innerHTML = `<tr><td colspan="${totalCols}" class="celda-msg">No hay ${esc(cfg.titulo.toLowerCase())} con esos filtros. Cambia la búsqueda o usa “Nuev${g} ${esc(cfg.singular.toLowerCase())}”.</td></tr>`;
            return;
        }
        tbody.innerHTML = items.map((it) => `
            <tr data-id="${it._id}" class="${it._id === editandoId ? 'resaltado' : ''}">
                ${cfg.columnas.map((c) => `<td>${c.render(it)}</td>`).join('')}
                <td class="acciones">
                    ${(cfg.acciones || []).map((a, i) => `<button class="btn fantasma chico" data-extra="${i}">${esc(a.texto)}</button>`).join('')}
                    <button class="btn fantasma icono" data-accion="editar" aria-label="Editar" title="Editar">${ICONOS.editar}</button>
                    <button class="btn fantasma icono rojo" data-accion="eliminar" aria-label="Eliminar" title="Eliminar">${ICONOS.borrar}</button>
                </td>
            </tr>`).join('');
    }

    tbody.addEventListener('click', async (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const item = items.find((i) => i._id === btn.closest('tr').dataset.id);
        if (!item) return;
        if (btn.dataset.accion === 'editar') return editar(item);
        if (btn.dataset.accion === 'eliminar') return eliminar(item);
        if (btn.dataset.extra !== undefined) return cfg.acciones[Number(btn.dataset.extra)].accion(item, cargar);
    });

    // ------------------------------------------------ Validación
    function limpiarError(nombre) {
        const div = form.querySelector(`[data-campo="${nombre}"]`);
        if (!div) return;
        div.classList.remove('invalido');
        const err = div.querySelector('.error-campo');
        if (err) err.textContent = '';
    }
    function marcarError(nombre, mensaje) {
        const div = form.querySelector(`[data-campo="${nombre}"]`);
        if (!div) return false;
        div.classList.add('invalido');
        const err = div.querySelector('.error-campo');
        if (err) err.textContent = mensaje;
        return true;
    }
    function limpiarErrores() { cfg.campos.forEach((c) => limpiarError(c.name)); }

    function validarFormulario() {
        limpiarErrores();
        let valido = true;
        for (const c of cfg.campos) {
            const el = form.elements[c.name];
            if (typeof el.value === 'string' && c.type !== 'select' && c.type !== 'checkbox') el.value = el.value.trim();
            const error = c.validar ? c.validar(el.value, form) : '';
            if (error) {
                valido = false;
                marcarError(c.name, error);
            } else if (!el.checkValidity()) {
                valido = false;
                const msg = el.validity.valueMissing ? 'Este campo es obligatorio'
                    : (c.mensaje || el.validationMessage);
                marcarError(c.name, msg);
            }
        }
        if (!valido) form.querySelector('.invalido input, .invalido select, .invalido textarea')?.focus();
        return valido;
    }

    // ------------------------------------------------ Leer / llenar formulario
    function leerFormulario() {
        const body = {};
        for (const c of cfg.campos) {
            const el = form.elements[c.name];
            let v;
            if (c.type === 'checkbox') v = el.checked;
            else if (c.type === 'number') v = el.value === '' ? null : Number(el.value);
            else if (c.type === 'date') v = el.value ? `${el.value}T12:00:00` : null; // mediodía: evita desfase por zona horaria
            else v = el.value.trim();
            if (!editandoId && (v === '' || v === null)) continue; // al crear, no mandamos vacíos
            body[c.name] = v;
        }
        return body;
    }

    function llenarFormulario(item) {
        for (const c of cfg.campos) {
            const el = form.elements[c.name];
            let v = c.valorEdicion ? c.valorEdicion(item) : item[c.name];
            if (v && typeof v === 'object' && v._id) v = v._id;
            if (c.type === 'checkbox') el.checked = !!v;
            else if (c.type === 'date') el.value = v ? String(v).slice(0, 10) : '';
            else el.value = v ?? '';
        }
    }

    function modoCrear() {
        editandoId = null;
        form.reset();
        limpiarErrores();
        tituloForm.textContent = `Nuev${g} ${cfg.singular.toLowerCase()}`;
        subForm.textContent = 'Los campos con * son obligatorios.';
        btnGuardar.textContent = `Registrar ${cfg.singular.toLowerCase()}`;
        document.getElementById('btn-limpiar').textContent = 'Limpiar';
        pintar();
    }

    function nuevo() {
        modoCrear();
        cajon.abrir();
    }

    function editar(item) {
        editandoId = item._id;
        limpiarErrores();
        llenarFormulario(item);
        tituloForm.textContent = `Editar ${cfg.singular.toLowerCase()}`;
        subForm.textContent = cfg.nombreItem(item);
        btnGuardar.textContent = 'Guardar cambios';
        document.getElementById('btn-limpiar').textContent = 'Deshacer cambios';
        pintar();
        cajon.abrir();
    }

    async function eliminar(item) {
        const ok = await confirmar(`¿Eliminar ${g === 'a' ? 'la' : 'el'} ${cfg.singular.toLowerCase()} "${cfg.nombreItem(item)}"? Esta acción no se puede deshacer.`);
        if (!ok) return;
        try {
            await api(`/${cfg.recurso}/${item._id}`, { method: 'DELETE' });
            toast(`${cfg.singular} eliminad${g} correctamente`, 'exito');
            if (editandoId === item._id) { cajon.cerrar(); modoCrear(); }
            await cargar();
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    // ------------------------------------------------ Guardar
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validarFormulario()) {
            toast('Revisa los campos marcados en rojo', 'error');
            return;
        }
        const body = leerFormulario();
        const textoOriginal = btnGuardar.textContent;
        btnGuardar.disabled = true;
        btnGuardar.textContent = 'Guardando…';
        try {
            if (editandoId) {
                await api(`/${cfg.recurso}/${editandoId}`, { method: 'PUT', body });
                toast(`${cfg.singular} actualizad${g} correctamente`, 'exito');
            } else {
                await api(`/${cfg.recurso}`, { method: 'POST', body });
                toast(`${cfg.singular} registrad${g} correctamente`, 'exito');
            }
            cajon.cerrar();
            modoCrear();
            await cargar();
        } catch (err) {
            let marcados = 0;
            for (const er of err.errores || []) if (marcarError(er.campo, er.mensaje)) marcados++;
            toast(err.message, 'error');
            if (marcados) form.querySelector('.invalido input, .invalido select, .invalido textarea')?.focus();
        } finally {
            btnGuardar.disabled = false;
            if (btnGuardar.textContent === 'Guardando…') btnGuardar.textContent = textoOriginal;
        }
    });

    document.getElementById('btn-nuevo').addEventListener('click', nuevo);
    document.getElementById('btn-limpiar').addEventListener('click', () => {
        if (editandoId) llenarFormulario(items.find((i) => i._id === editandoId) || {});
        else form.reset();
        limpiarErrores();
    });
    modoCrear();

    await cargar();
}

