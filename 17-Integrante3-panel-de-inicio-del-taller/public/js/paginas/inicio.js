/* ==========================================================
   Pantalla: Inicio
   La "línea de servicio" muestra cuántas órdenes hay en cada
   etapa del taller; debajo, cifras clave y listas de atención.
   Datos: GET /api/ordenes/resumen
   ========================================================== */
(async function () {
    const hoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
    const app = document.getElementById('app');
    app.innerHTML = `
        <header class="cabecera">
            <div><h1>El taller hoy</h1><p id="resumen-dia">${hoy.charAt(0).toUpperCase() + hoy.slice(1)}</p></div>
            <div class="acciones-cabecera">
                <a class="btn secundario" href="ordenes.html">Ver tablero</a>
                <a class="btn primario" href="ordenes.html#nueva">${ICONOS.mas} Nueva orden</a>
            </div>
        </header>
        <div id="contenido"><p class="vacio">Cargando el resumen del taller…</p></div>`;

    const cont = document.getElementById('contenido');
    try {
        const r = await api('/ordenes/resumen');
        const t = r.totales;
        const etapa = (estado) => r.porEstado.find((e) => e.estado === estado) || { cantidad: 0, monto: 0 };
        const canceladas = etapa('Cancelada').cantidad;

        document.getElementById('resumen-dia').textContent +=
            ` · ${t.ordenesAbiertas} ${t.ordenesAbiertas === 1 ? 'orden abierta' : 'órdenes abiertas'}`;

        const etapas = [
            ['Pendiente', 'En espera de revisión', 'e1'],
            ['En proceso', 'En la bahía', 'e2'],
            ['Terminada', 'Lista para entregar', 'e3'],
            ['Entregada', 'Entregada al cliente', 'e4'],
        ];

        const maxStockMin = (x) => Math.max(1, x.stockMinimo);

        cont.innerHTML = `
            <nav class="linea-servicio" aria-label="Órdenes por etapa">
                ${etapas.map(([estado, texto, cls]) => {
                    const e = etapa(estado);
                    return `
                    <a class="etapa ${cls}" href="ordenes.html?estado=${encodeURIComponent(estado)}" aria-label="${e.cantidad} órdenes en ${estado}">
                        <span class="cifra">${e.cantidad}</span>
                        <span><span class="nombre">${texto}</span><br><span class="monto">${fmtMoneda(e.monto)}</span></span>
                    </a>`;
                }).join('')}
            </nav>

            <div class="franja">
                <div class="dato"><div class="valor">${fmtMoneda(r.ingresos)}</div><div class="etiqueta">Ingresos de órdenes terminadas y entregadas</div></div>
                <a class="dato" href="clientes.html"><div class="valor">${fmtNumero(t.clientes)}</div><div class="etiqueta">Clientes</div></a>
                <a class="dato" href="vehiculos.html"><div class="valor">${fmtNumero(t.vehiculos)}</div><div class="etiqueta">Vehículos registrados</div></a>
                <a class="dato" href="mecanicos.html"><div class="valor">${t.mecanicosActivos}<span class="sub" style="font-family:var(--texto);font-size:15px;font-weight:500"> de ${t.mecanicos}</span></div><div class="etiqueta">Mecánicos activos</div></a>
                <a class="dato" href="refacciones.html"><div class="valor">${fmtNumero(t.refacciones)}</div><div class="etiqueta">${r.bajoStock.length ? `Refacciones · ${r.bajoStock.length} por resurtir` : 'Refacciones en inventario'}</div></a>
            </div>

            <div class="panel-grid">
                <section class="bloque">
                    <div class="bloque-cabeza"><h2>Últimas órdenes</h2><a class="btn fantasma chico" href="ordenes.html">Ir al tablero</a></div>
                    ${r.recientes.length ? `<ul class="renglones">${r.recientes.map((o) => `
                        <li>
                            ${o.vehiculo ? placa(o.vehiculo.placas) : ''}
                            <div class="crece">
                                <div><strong>${o.vehiculo ? `${esc(o.vehiculo.marca)} ${esc(o.vehiculo.modelo)}` : 'Vehículo eliminado'}</strong> <span class="sub">· ${esc(o.cliente?.nombre || '')}</span></div>
                                <div class="sub"><span class="folio" style="font-size:14px">${esc(o.folio)}</span> · ${fmtFecha(o.fechaIngreso)} · ${esc(o.mecanico?.nombre || 'Sin mecánico')}</div>
                            </div>
                            ${badge(o.estado, COLOR_ESTADO[o.estado])}
                            <span class="num" style="min-width:92px;text-align:right">${fmtMoneda(o.total)}</span>
                        </li>`).join('')}</ul>`
                        : '<p class="vacio">Aún no hay órdenes. Crea la primera con “Nueva orden”.</p>'}
                    ${canceladas ? `<p class="sub" style="padding:0 20px 16px;margin:0">${canceladas} ${canceladas === 1 ? 'orden cancelada' : 'órdenes canceladas'} en el historial.</p>` : ''}
                </section>

                <div>
                    <section class="bloque">
                        <div class="bloque-cabeza"><h2>Por resurtir</h2><a class="btn fantasma chico" href="refacciones.html">Inventario</a></div>
                        ${r.bajoStock.length ? `<ul class="renglones">${r.bajoStock.map((x) => `
                            <li>
                                <div class="crece"><div><strong>${esc(x.nombre)}</strong></div><div class="sub">${esc(x.codigo)}</div></div>
                                <div class="medidor" role="img" aria-label="${x.stock} de ${x.stockMinimo} mínimo"><span style="width:${Math.min(100, (x.stock / maxStockMin(x)) * 100)}%"></span></div>
                                <span class="sub" style="min-width:74px;text-align:right"><b class="num" style="color:var(--freno)">${x.stock}</b> de ${x.stockMinimo}</span>
                            </li>`).join('')}</ul>`
                            : '<p class="vacio">Todas las refacciones están arriba de su mínimo.</p>'}
                    </section>

                    <section class="bloque">
                        <div class="bloque-cabeza"><h2>Carga por mecánico</h2></div>
                        ${r.topMecanicos.length ? `<ul class="renglones">${r.topMecanicos.map((m) => `
                            <li>
                                <div class="crece"><div><strong>${esc(m.nombre)}</strong></div><div class="sub">${esc(m.especialidad)}</div></div>
                                <span style="text-align:right"><span class="num">${m.ordenes}</span> <span class="sub">${m.ordenes === 1 ? 'orden' : 'órdenes'}</span><div class="sub">${fmtMoneda(m.monto)}</div></span>
                            </li>`).join('')}</ul>`
                            : '<p class="vacio">Todavía no hay órdenes asignadas.</p>'}
                    </section>
                </div>
            </div>`;
    } catch (e) {
        cont.innerHTML = `<p class="vacio">No se pudo cargar el resumen: ${esc(e.message)}</p>`;
        toast(e.message, 'error');
    }
})();
