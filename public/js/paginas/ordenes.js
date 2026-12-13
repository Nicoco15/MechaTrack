/* ==========================================================
   Pantalla: Órdenes de servicio
   - Vista Tablero: cada orden es un ticket que se arrastra
     entre etapas (PATCH /api/ordenes/:id/estado).
   - Vista Lista: tabla con filtros y cambio rápido de estado.
   - Cajón lateral para crear y editar órdenes con refacciones.
   ========================================================== */
(async function () {
    const ETAPAS = [
        { estado: 'Pendiente', color: 'var(--senal)' },
        { estado: 'En proceso', color: 'var(--proceso)' },
        { estado: 'Terminada', color: 'var(--ok)' },
        { estado: 'Entregada', color: 'var(--overol)' },
        { estado: 'Cancelada', color: 'var(--freno)' },
    ];
    const CERRADOS = ['Entregada', 'Cancelada'];
    const params = new URLSearchParams(location.search);
    let vista = params.get('estado') ? 'lista' : 'tablero';
    try { vista = params.get('estado') ? 'lista' : (localStorage.getItem('mt-vista') || 'tablero'); } catch { /* sin storage */ }

    const app = document.getElementById('app');
    app.innerHTML = `
        <header class="cabecera">
            <div><h1>Órdenes de servicio</h1><p>Arrastra cada ticket a la etapa en la que va el trabajo. Las refacciones de una orden se descuentan del inventario.</p></div>
            <div class="acciones-cabecera">
                <div class="conmutador" role="group" aria-label="Vista">
                    <button type="button" data-vista="tablero">${ICONOS.tablero} Tablero</button>
                    <button type="button" data-vista="lista">${ICONOS.lista} Lista</button>
                </div>
                <button class="btn primario" id="btn-nueva">${ICONOS.mas} Nueva orden</button>
            </div>
        </header>

        <section class="hoja" style="margin-bottom:18px">
            <div class="barra-herramientas" id="filtros">
                <input type="search" class="buscar" data-filtro="buscar" placeholder="Buscar por folio o servicio" aria-label="Buscar por folio o servicio">
                <select data-filtro="mecanico" aria-label="Mecánico"><option value="">Todos los mecánicos</option></select>
                <select data-filtro="estado" aria-label="Estado" data-solo="lista"><option value="">Todos los estados</option></select>
                <label class="filtro-fecha">Desde <input type="date" data-filtro="desde"></label>
                <label class="filtro-fecha">Hasta <input type="date" data-filtro="hasta"></label>
                <select data-filtro="ordenar" aria-label="Ordenar" data-solo="lista">
                    <option value="-fechaIngreso">Más recientes</option>
                    <option value="fechaIngreso">Más antiguas</option>
                    <option value="-total">Mayor total</option>
                    <option value="estado">Por estado</option>
                </select>
                <span class="contador" id="contador" aria-live="polite">—</span>
            </div>
        </section>

        <div id="vista-tablero" class="tablero"></div>

        <section class="hoja" id="vista-lista">
            <div class="tabla-wrap">
                <table>
                    <thead><tr><th>Folio</th><th>Vehículo</th><th>Servicio</th><th>Mecánico</th><th>Estado</th><th>Total</th><th><span hidden>Acciones</span></th></tr></thead>
                    <tbody id="tbody"></tbody>
                </table>
            </div>
        </section>

        <div class="velo" hidden></div>
        <aside class="cajon ancho" id="cajon" role="dialog" aria-modal="true" aria-labelledby="form-titulo">
            <div class="cajon-cabeza">
                <div><h2 id="form-titulo">Nueva orden</h2><div class="sub" id="form-sub"></div></div>
                <button type="button" class="btn fantasma icono" data-cerrar aria-label="Cerrar">${ICONOS.cerrar}</button>
            </div>
            <form id="formulario" class="cajon-cuerpo" novalidate>
                <div class="campos">
                    <div class="campo completo" data-campo="vehiculo">
                        <label for="vehiculo">Vehículo <span class="req">*</span></label>
                        <select id="vehiculo" name="vehiculo" required></select>
                        <span class="ayuda" id="ayuda-cliente">El cliente se toma del vehículo.</span>
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo completo" data-campo="mecanico">
                        <label for="mecanico">Mecánico asignado <span class="req">*</span></label>
                        <select id="mecanico" name="mecanico" required></select>
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo" data-campo="prioridad">
                        <label for="prioridad">Prioridad</label>
                        <select id="prioridad" name="prioridad"></select>
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo" data-campo="kilometraje">
                        <label for="kilometraje">Kilometraje al ingresar</label>
                        <input id="kilometraje" name="kilometraje" type="number" min="0" max="2000000" step="1" placeholder="45000">
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo" data-campo="estado" hidden>
                        <label for="estado">Estado</label>
                        <select id="estado" name="estado"></select>
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo" data-campo="fechaEntrega" hidden>
                        <label for="fechaEntrega">Fecha de entrega</label>
                        <input id="fechaEntrega" name="fechaEntrega" type="date">
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo completo" data-campo="descripcion">
                        <label for="descripcion">Servicio solicitado <span class="req">*</span></label>
                        <textarea id="descripcion" name="descripcion" required minlength="5" maxlength="500" rows="2" placeholder="Cambio de aceite y revisión de frenos"></textarea>
                        <span class="error-campo"></span>
                    </div>
                    <div class="campo completo" data-campo="diagnostico">
                        <label for="diagnostico">Diagnóstico</label>
                        <textarea id="diagnostico" name="diagnostico" maxlength="1000" rows="2" placeholder="Lo que encontró el mecánico (opcional)"></textarea>
                        <span class="error-campo"></span>
                    </div>
                </div>

                <div class="seccion-titulo">
                    <span>Refacciones</span>
                    <button type="button" class="btn secundario chico" id="agregar-item">${ICONOS.mas} Agregar pieza</button>
                </div>
                <div class="items" id="items"></div>
                <p class="sub" id="sin-items">Esta orden aún no usa refacciones.</p>

                <div class="campo" data-campo="manoObra" style="margin-top:16px;max-width:220px">
                    <label for="manoObra">Mano de obra ($)</label>
                    <input id="manoObra" name="manoObra" type="number" min="0" max="1000000" step="0.01" value="0">
                    <span class="error-campo"></span>
                </div>

                <div class="totales">
                    <div><span>Refacciones</span><span id="t-refacciones">$0.00</span></div>
                    <div><span>Mano de obra</span><span id="t-mano">$0.00</span></div>
                    <div class="gran-total"><span>Total</span><span id="t-total">$0.00</span></div>
                </div>
            </form>
            <div class="cajon-pie">
                <button type="button" class="btn secundario" data-cerrar>Cancelar</button>
                <button type="submit" form="formulario" class="btn primario" id="btn-guardar">Crear orden</button>
            </div>
        </aside>`;

    const form = document.getElementById('formulario');
    const tbody = document.getElementById('tbody');
    const contItems = document.getElementById('items');
    const btnGuardar = document.getElementById('btn-guardar');
    const filtros = document.getElementById('filtros');
    const tablero = document.getElementById('vista-tablero');
    const cajon = controlCajon(document.getElementById('cajon'));

    let cat = { estados: [], prioridades: [] };
    let vehiculos = [], mecanicos = [], refacciones = [], ordenes = [];
    let editando = null;

    // ------------------------------------------------ Vista
    function aplicarVista() {
        app.querySelectorAll('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vista === vista)));
        tablero.hidden = vista !== 'tablero';
        document.getElementById('vista-lista').hidden = vista !== 'lista';
        filtros.querySelectorAll('[data-solo="lista"]').forEach((el) => { el.hidden = vista !== 'lista'; });
    }
    app.querySelector('.conmutador').addEventListener('click', (e) => {
        const b = e.target.closest('[data-vista]');
        if (!b || b.dataset.vista === vista) return;
        vista = b.dataset.vista;
        try { localStorage.setItem('mt-vista', vista); } catch { /* sin storage */ }
        aplicarVista();
        cargar();
    });

    // ------------------------------------------------ Catálogos
    async function cargarOpciones() {
        [cat, vehiculos, mecanicos, refacciones] = await Promise.all([
            catalogos(),
            api('/vehiculos?ordenar=placas'),
            api('/mecanicos?ordenar=nombre'),
            api('/refacciones?ordenar=nombre'),
        ]);
        form.elements.vehiculo.innerHTML = '<option value="">Elige el vehículo por sus placas</option>' +
            vehiculos.map((v) => `<option value="${v._id}">${esc(v.placas)} · ${esc(v.marca)} ${esc(v.modelo)} ${v.anio} — ${esc(v.cliente?.nombre || 'sin cliente')}</option>`).join('');
        pintarMecanicos();
        form.elements.prioridad.innerHTML = cat.prioridades.map((p) => `<option ${p === 'Media' ? 'selected' : ''}>${p}</option>`).join('');
        form.elements.estado.innerHTML = cat.estados.map((e) => `<option>${e}</option>`).join('');
        const selEstado = filtros.querySelector('[data-filtro="estado"]');
        selEstado.insertAdjacentHTML('beforeend', cat.estados.map((e) => `<option>${e}</option>`).join(''));
        if (params.get('estado')) selEstado.value = params.get('estado');
        filtros.querySelector('[data-filtro="mecanico"]').insertAdjacentHTML('beforeend',
            mecanicos.map((m) => `<option value="${m._id}">${esc(m.nombre)}</option>`).join(''));
    }

    function pintarMecanicos(actualId) {
        const lista = mecanicos.filter((m) => m.activo || m._id === actualId);
        form.elements.mecanico.innerHTML = '<option value="">Elige quién hará el trabajo</option>' +
            lista.map((m) => `<option value="${m._id}">${esc(m.nombre)} — ${esc(m.especialidad)}${m.activo ? '' : ' (inactivo)'}</option>`).join('');
    }

    // ------------------------------------------------ Refacciones de la orden
    const previas = () => new Map((editando?.refacciones || []).map((r) => [String(r.refaccion?._id || r.refaccion), r.cantidad]));
    const disponible = (ref) => ref.stock + (previas().get(ref._id) || 0);

    function agregarItem(refaccionId = '', cantidad = 1) {
        const fila = document.createElement('div');
        fila.className = 'item-fila';
        fila.innerHTML = `
            <select aria-label="Refacción" required>
                <option value="">Elige la pieza</option>
                ${refacciones.map((r) => {
                    const disp = disponible(r);
                    return `<option value="${r._id}" ${disp <= 0 && r._id !== refaccionId ? 'disabled' : ''}>
                        ${esc(r.nombre)} — ${fmtMoneda(r.precio)} (hay ${disp})</option>`;
                }).join('')}
            </select>
            <input type="number" min="1" max="10000" step="1" value="${cantidad}" aria-label="Cantidad" required>
            <span class="subtotal">$0.00</span>
            <button type="button" class="btn fantasma icono rojo" title="Quitar pieza" aria-label="Quitar pieza">${ICONOS.cerrar}</button>`;
        fila.querySelector('select').value = refaccionId;
        fila.querySelector('button').addEventListener('click', () => { fila.remove(); recalcular(); });
        fila.addEventListener('input', recalcular);
        bloquearTeclasNumero(fila.querySelector('input'), { attrs: { step: 1 } });
        contItems.append(fila);
        recalcular();
    }

    function leerItems() {
        return [...contItems.querySelectorAll('.item-fila')].map((f) => ({
            refaccion: f.querySelector('select').value,
            cantidad: Number(f.querySelector('input').value),
            fila: f,
        }));
    }

    function recalcular() {
        let totalRef = 0;
        for (const it of leerItems()) {
            const ref = refacciones.find((r) => r._id === it.refaccion);
            const sub = ref ? ref.precio * (it.cantidad || 0) : 0;
            totalRef += sub;
            it.fila.querySelector('.subtotal').textContent = fmtMoneda(sub);
            const excede = ref && it.cantidad > disponible(ref);
            it.fila.querySelector('input').style.borderColor = excede ? 'var(--freno)' : '';
            it.fila.querySelector('input').title = excede ? `Solo hay ${disponible(ref)}` : '';
        }
        const mano = Number(form.elements.manoObra.value) || 0;
        document.getElementById('t-refacciones').textContent = fmtMoneda(totalRef);
        document.getElementById('t-mano').textContent = fmtMoneda(mano);
        document.getElementById('t-total').textContent = fmtMoneda(totalRef + mano);
        document.getElementById('sin-items').hidden = contItems.children.length > 0;
    }

    document.getElementById('agregar-item').addEventListener('click', () => agregarItem());
    form.elements.manoObra.addEventListener('input', recalcular);
    form.elements.vehiculo.addEventListener('change', () => {
        const v = vehiculos.find((x) => x._id === form.elements.vehiculo.value);
        document.getElementById('ayuda-cliente').textContent = v
            ? `Dueño: ${v.cliente?.nombre || '—'} · Último kilometraje: ${fmtNumero(v.kilometraje)} km`
            : 'El cliente se toma del vehículo.';
    });

    // ------------------------------------------------ Validación
    const CAMPOS = ['vehiculo', 'mecanico', 'prioridad', 'kilometraje', 'estado', 'fechaEntrega', 'descripcion', 'diagnostico', 'manoObra'];
    function limpiarError(n) {
        const d = form.querySelector(`[data-campo="${n}"]`);
        if (!d) return;
        d.classList.remove('invalido');
        d.querySelector('.error-campo').textContent = '';
    }
    function marcarError(n, msg) {
        const d = form.querySelector(`[data-campo="${n}"]`);
        if (!d) return false;
        d.classList.add('invalido');
        d.querySelector('.error-campo').textContent = msg;
        return true;
    }
    CAMPOS.forEach((n) => form.elements[n].addEventListener('input', () => limpiarError(n)));
    bloquearTeclasNumero(form.elements.kilometraje, { attrs: { step: 1 } });
    bloquearTeclasNumero(form.elements.manoObra, { attrs: { step: '0.01' } });
    const MENSAJES = {
        kilometraje: 'Entero entre 0 y 2,000,000',
        manoObra: 'Entre 0 y 1,000,000, con máximo 2 decimales',
        descripcion: 'Describe el servicio con al menos 5 caracteres',
        fechaEntrega: 'No puede ser antes de la fecha de ingreso',
    };

    function validar() {
        CAMPOS.forEach(limpiarError);
        let ok = true;
        for (const n of CAMPOS) {
            const el = form.elements[n];
            if (el.tagName === 'TEXTAREA') el.value = el.value.trim();
            if (!el.closest('[hidden]') && !el.checkValidity()) {
                ok = false;
                marcarError(n, el.validity.valueMissing ? 'Este campo es obligatorio' : (MENSAJES[n] || el.validationMessage));
            }
        }
        const desc = form.elements.descripcion.value;
        if (desc && !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(desc)) {
            ok = false;
            marcarError('descripcion', 'La descripción debe tener letras');
        }
        const items = leerItems();
        if (items.some((i) => !i.refaccion || !Number.isInteger(i.cantidad) || i.cantidad < 1)) {
            ok = false;
            toast('Cada pieza necesita una refacción y una cantidad entera mayor a 0', 'error');
        }
        for (const i of items) {
            const ref = refacciones.find((r) => r._id === i.refaccion);
            if (ref && i.cantidad > disponible(ref)) {
                ok = false;
                toast(`Solo hay ${disponible(ref)} pieza(s) de ${ref.nombre}`, 'error');
            }
        }
        if (!ok) form.querySelector('.invalido input, .invalido select, .invalido textarea')?.focus();
        return ok;
    }

    // ------------------------------------------------ Crear / editar
    function modoCrear() {
        editando = null;
        form.reset();
        contItems.innerHTML = '';
        CAMPOS.forEach(limpiarError);
        pintarMecanicos();
        form.elements.prioridad.value = 'Media';
        form.querySelector('[data-campo="estado"]').hidden = true;
        form.querySelector('[data-campo="fechaEntrega"]').hidden = true;
        document.getElementById('form-titulo').textContent = 'Nueva orden';
        document.getElementById('form-sub').textContent = 'Entra como Pendiente. Los campos con * son obligatorios.';
        document.getElementById('ayuda-cliente').textContent = 'El cliente se toma del vehículo.';
        btnGuardar.textContent = 'Crear orden';
        recalcular();
    }

    async function editar(id) {
        try {
            const o = await api(`/ordenes/${id}`);
            if (CERRADOS.includes(o.estado)) {
                return toast(`La orden ${o.folio} está ${o.estado.toLowerCase()} y ya no se puede editar`, 'info');
            }
            refacciones = await api('/refacciones?ordenar=nombre');
            editando = o;
            CAMPOS.forEach(limpiarError);
            pintarMecanicos(o.mecanico?._id);
            form.elements.vehiculo.value = o.vehiculo?._id || '';
            form.elements.vehiculo.dispatchEvent(new Event('change'));
            form.elements.mecanico.value = o.mecanico?._id || '';
            form.elements.prioridad.value = o.prioridad;
            form.elements.kilometraje.value = o.kilometraje ?? '';
            form.elements.estado.value = o.estado;
            form.elements.fechaEntrega.value = o.fechaEntrega ? o.fechaEntrega.slice(0, 10) : '';
            form.elements.descripcion.value = o.descripcion;
            form.elements.diagnostico.value = o.diagnostico || '';
            form.elements.manoObra.value = o.manoObra;
            contItems.innerHTML = '';
            o.refacciones.forEach((r) => agregarItem(r.refaccion?._id || r.refaccion, r.cantidad));
            form.querySelector('[data-campo="estado"]').hidden = false;
            form.querySelector('[data-campo="fechaEntrega"]').hidden = false;
            document.getElementById('form-titulo').textContent = `Orden ${o.folio}`;
            document.getElementById('form-sub').textContent = `Ingresó el ${fmtFecha(o.fechaIngreso)} · ${o.cliente?.nombre || ''}`;
            btnGuardar.textContent = 'Guardar cambios';
            recalcular();
            pintar();
            cajon.abrir();
        } catch (e) {
            toast(e.message, 'error');
        }
    }

    function leerFormulario() {
        const num = (v) => (v === '' ? null : Number(v));
        const body = {
            vehiculo: form.elements.vehiculo.value,
            mecanico: form.elements.mecanico.value,
            prioridad: form.elements.prioridad.value,
            descripcion: form.elements.descripcion.value.trim(),
            diagnostico: form.elements.diagnostico.value.trim(),
            manoObra: num(form.elements.manoObra.value) ?? 0,
            refacciones: leerItems().map(({ refaccion, cantidad }) => ({ refaccion, cantidad })),
        };
        const km = num(form.elements.kilometraje.value);
        if (km !== null || editando) body.kilometraje = km;
        if (editando) {
            body.estado = form.elements.estado.value;
            body.fechaEntrega = form.elements.fechaEntrega.value ? `${form.elements.fechaEntrega.value}T12:00:00` : null;
        }
        return body;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!validar()) {
            if (form.querySelector('.invalido')) toast('Revisa los campos marcados en rojo', 'error');
            return;
        }
        const texto = btnGuardar.textContent;
        btnGuardar.disabled = true;
        btnGuardar.textContent = 'Guardando…';
        try {
            if (editando) {
                const o = await api(`/ordenes/${editando._id}`, { method: 'PUT', body: leerFormulario() });
                toast(`Orden ${o.folio} actualizada`, 'exito');
            } else {
                const o = await api('/ordenes', { method: 'POST', body: leerFormulario() });
                toast(`Orden ${o.folio} creada por ${fmtMoneda(o.total)}`, 'exito');
            }
            refacciones = await api('/refacciones?ordenar=nombre');
            cajon.cerrar();
            modoCrear();
            await cargar();
        } catch (err) {
            (err.errores || []).forEach((er) => marcarError(er.campo, er.mensaje));
            toast(err.message, 'error');
        } finally {
            btnGuardar.disabled = false;
            if (btnGuardar.textContent === 'Guardando…') btnGuardar.textContent = texto;
        }
    });
    document.getElementById('btn-nueva').addEventListener('click', () => { modoCrear(); cajon.abrir(); });

    // ------------------------------------------------ Acciones compartidas
    async function cambiarEstado(orden, estado) {
        if (orden.estado === estado) return false;
        if (CERRADOS.includes(estado)) {
            const ok = await confirmar(
                `La orden ${orden.folio} pasará a ${estado.toLowerCase()} y ya no se podrá editar.` +
                (estado === 'Cancelada' ? ' Sus refacciones regresarán al inventario.' : ''),
                `Marcar como ${estado.toLowerCase()}`
            );
            if (!ok) return false;
        }
        try {
            await api(`/ordenes/${orden._id}/estado`, { method: 'PATCH', body: { estado } });
            toast(`Orden ${orden.folio} movida a ${estado}`, 'exito');
            if (estado === 'Cancelada') refacciones = await api('/refacciones?ordenar=nombre');
            if (editando?._id === orden._id) { cajon.cerrar(); modoCrear(); }
            await cargar();
            return true;
        } catch (err) {
            toast(err.message, 'error');
            return false;
        }
    }

    async function eliminar(orden) {
        const abierta = !CERRADOS.includes(orden.estado);
        const ok = await confirmar(`Se eliminará la orden ${orden.folio}.${abierta ? ' Sus refacciones regresarán al inventario.' : ''} Esta acción no se puede deshacer.`);
        if (!ok) return;
        try {
            const r = await api(`/ordenes/${orden._id}`, { method: 'DELETE' });
            toast(r.msg, 'exito');
            if (editando?._id === orden._id) { cajon.cerrar(); modoCrear(); }
            refacciones = await api('/refacciones?ordenar=nombre');
            await cargar();
        } catch (err) { toast(err.message, 'error'); }
    }

    // ------------------------------------------------ Datos
    function leerFiltros() {
        const p = {};
        filtros.querySelectorAll('[data-filtro]').forEach((el) => {
            if (vista === 'tablero' && el.dataset.solo === 'lista') return;
            p[el.dataset.filtro] = el.value.trim();
        });
        if (vista === 'tablero') { p.ordenar = '-fechaIngreso'; p.limite = 500; }
        return p;
    }

    async function cargar() {
        if (vista === 'lista') tbody.innerHTML = '<tr><td colspan="7" class="celda-msg">Cargando órdenes…</td></tr>';
        try {
            ordenes = await api(`/ordenes${qs(leerFiltros())}`);
            pintar();
        } catch (e) {
            const msg = `No se pudieron cargar las órdenes: ${esc(e.message)}`;
            if (vista === 'lista') tbody.innerHTML = `<tr><td colspan="7" class="celda-msg">${msg}</td></tr>`;
            else tablero.innerHTML = `<p class="vacio">${msg}</p>`;
            toast(e.message, 'error');
        }
    }

    function pintar() {
        document.getElementById('contador').innerHTML = `<b>${ordenes.length}</b> ${ordenes.length === 1 ? 'orden' : 'órdenes'}`;
        if (vista === 'tablero') pintarTablero(); else pintarLista();
    }

    // ------------------------------------------------ Tablero
    const icoPersona = ICONOS.persona;
    const icoLlave = ICONOS.mecanicos;

    function ticket(o) {
        const etapa = ETAPAS.find((e) => e.estado === o.estado);
        const cerrada = CERRADOS.includes(o.estado);
        return `
            <article class="ticket ${cerrada ? 'bloqueado' : ''}" data-id="${o._id}" ${cerrada ? '' : 'draggable="true"'}
                     style="--estado:${etapa?.color}" aria-label="Orden ${esc(o.folio)}, ${esc(o.estado)}">
                <div class="ticket-cabeza">
                    <span class="folio">${esc(o.folio)}</span>
                    ${badge(o.prioridad === 'Alta' ? 'Urgente' : o.prioridad, `${COLOR_PRIORIDAD[o.prioridad]} liso`)}
                </div>
                ${o.vehiculo ? `<div class="ticket-vehiculo">${placa(o.vehiculo.placas)}<strong>${esc(o.vehiculo.marca)} ${esc(o.vehiculo.modelo)}</strong></div>` : ''}
                <p title="${esc(o.descripcion)}">${esc(o.descripcion)}</p>
                <div class="ticket-personas">
                    <span>${icoPersona}${esc(o.cliente?.nombre || '—')}</span>
                    <span>${icoLlave}${esc(o.mecanico?.nombre || '—')}</span>
                </div>
                <div class="ticket-pie">
                    <span class="num">${fmtMoneda(o.total)}</span>
                    <span class="botones">
                        ${cerrada ? '' : `<button class="btn fantasma icono" data-accion="editar" aria-label="Editar orden ${esc(o.folio)}" title="Editar">${ICONOS.editar}</button>`}
                        <button class="btn fantasma icono rojo" data-accion="eliminar" aria-label="Eliminar orden ${esc(o.folio)}" title="Eliminar">${ICONOS.borrar}</button>
                    </span>
                </div>
            </article>`;
    }

    function pintarTablero() {
        tablero.innerHTML = ETAPAS.map(({ estado, color }) => {
            const lista = ordenes.filter((o) => o.estado === estado);
            return `
                <section class="columna ${CERRADOS.includes(estado) ? 'cerrada' : ''}" data-estado="${estado}" aria-label="${estado}">
                    <div class="columna-cabeza">
                        <h3><i style="background:${color}"></i>${estado}</h3>
                        <span class="cuenta">${lista.length}</span>
                    </div>
                    <div class="columna-lista">
                        ${lista.length ? lista.map(ticket).join('') : `<div class="columna-vacia">${estado === 'Pendiente' ? 'Sin órdenes en espera' : 'Arrastra una orden aquí'}</div>`}
                    </div>
                </section>`;
        }).join('');
    }

    let arrastrada = null;
    tablero.addEventListener('dragstart', (e) => {
        const t = e.target.closest('.ticket[draggable]');
        if (!t) return;
        arrastrada = ordenes.find((o) => o._id === t.dataset.id);
        t.classList.add('arrastrando');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', t.dataset.id);
    });
    tablero.addEventListener('dragend', (e) => {
        e.target.closest('.ticket')?.classList.remove('arrastrando');
        tablero.querySelectorAll('.sobre').forEach((c) => c.classList.remove('sobre'));
    });
    tablero.addEventListener('dragover', (e) => {
        const col = e.target.closest('.columna');
        if (!col || !arrastrada) return;
        e.preventDefault();
        tablero.querySelectorAll('.sobre').forEach((c) => c !== col && c.classList.remove('sobre'));
        if (col.dataset.estado !== arrastrada.estado) col.classList.add('sobre');
    });
    tablero.addEventListener('drop', async (e) => {
        const col = e.target.closest('.columna');
        if (!col || !arrastrada) return;
        e.preventDefault();
        col.classList.remove('sobre');
        const orden = arrastrada;
        arrastrada = null;
        await cambiarEstado(orden, col.dataset.estado);
    });
    tablero.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-accion]');
        if (!btn) return;
        const orden = ordenes.find((o) => o._id === btn.closest('.ticket').dataset.id);
        if (btn.dataset.accion === 'editar') editar(orden._id);
        if (btn.dataset.accion === 'eliminar') eliminar(orden);
    });

    // ------------------------------------------------ Lista
    function pintarLista() {
        if (!ordenes.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="celda-msg">No hay órdenes con esos filtros. Cambia la búsqueda o crea una con “Nueva orden”.</td></tr>';
            return;
        }
        tbody.innerHTML = ordenes.map((o) => {
            const cerrada = CERRADOS.includes(o.estado);
            return `
            <tr data-id="${o._id}" class="${editando?._id === o._id ? 'resaltado' : ''}">
                <td><span class="folio">${esc(o.folio)}</span><div class="sub">${fmtFecha(o.fechaIngreso)}</div></td>
                <td>${o.vehiculo ? `${placa(o.vehiculo.placas)}<div class="sub" style="margin-top:4px">${esc(o.vehiculo.marca)} ${esc(o.vehiculo.modelo)} · ${esc(o.cliente?.nombre || '')}</div>` : '—'}</td>
                <td style="max-width:260px">${esc(o.descripcion)}<div style="margin-top:4px">${badge(o.prioridad === 'Alta' ? 'Urgente' : o.prioridad, `${COLOR_PRIORIDAD[o.prioridad]} liso`)}</div></td>
                <td>${esc(o.mecanico?.nombre || '—')}<div class="sub">${esc(o.mecanico?.especialidad || '')}</div></td>
                <td>${cerrada
                    ? badge(o.estado, COLOR_ESTADO[o.estado])
                    : `<select class="select-estado" data-estado aria-label="Cambiar estado de ${esc(o.folio)}">
                        ${cat.estados.map((e) => `<option ${e === o.estado ? 'selected' : ''}>${e}</option>`).join('')}
                       </select>`}</td>
                <td><span class="num">${fmtMoneda(o.total)}</span><div class="sub">${o.refacciones.length} pieza(s)</div></td>
                <td class="acciones">
                    ${cerrada ? '' : `<button class="btn fantasma icono" data-accion="editar" aria-label="Editar" title="Editar">${ICONOS.editar}</button>`}
                    <button class="btn fantasma icono rojo" data-accion="eliminar" aria-label="Eliminar" title="Eliminar">${ICONOS.borrar}</button>
                </td>
            </tr>`;
        }).join('');
    }

    tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-accion]');
        if (!btn) return;
        const orden = ordenes.find((o) => o._id === btn.closest('tr').dataset.id);
        if (btn.dataset.accion === 'editar') editar(orden._id);
        if (btn.dataset.accion === 'eliminar') eliminar(orden);
    });
    tbody.addEventListener('change', async (e) => {
        if (!e.target.matches('[data-estado]')) return;
        const orden = ordenes.find((o) => o._id === e.target.closest('tr').dataset.id);
        const ok = await cambiarEstado(orden, e.target.value);
        if (!ok) e.target.value = orden.estado;
    });

    let t;
    filtros.addEventListener('input', (e) => {
        clearTimeout(t);
        t = setTimeout(cargar, e.target.type === 'search' ? 300 : 0);
    });

    // ------------------------------------------------ Inicio
    aplicarVista();
    try {
        await cargarOpciones();
    } catch (e) {
        toast(`No se pudieron cargar los catálogos: ${e.message}`, 'error');
    }
    modoCrear();
    if (location.hash === '#nueva') { cajon.abrir(); history.replaceState(null, '', location.pathname + location.search); }
    await cargar();
})();
