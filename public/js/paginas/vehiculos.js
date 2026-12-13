/* Pantalla: Vehículos */
const opcionesClientes = async () =>
    (await api('/clientes?campos=nombre,telefono&ordenar=nombre')).map((c) => ({ value: c._id, label: `${c.nombre} · ${c.telefono}` }));

const anioMax = new Date().getFullYear() + 1;

iniciarCRUD({
    recurso: 'vehiculos',
    titulo: 'Vehículos',
    descripcion: 'Cada vehículo pertenece a un cliente. Desde aquí puedes ver su historial de servicios.',
    singular: 'Vehículo',
    genero: 'o',
    nombreItem: (v) => `${v.marca} ${v.modelo} (${v.placas})`,
    campos: [
        { name: 'cliente', label: 'Cliente (dueño)', type: 'select', required: true, completo: true, placeholder: 'Selecciona un cliente…', cargarOpciones: opcionesClientes },
        { name: 'marca', label: 'Marca', required: true, quitar: SOLO.marca, mensaje: 'Letras, números o guiones (mínimo 2)', validar: (v) => (v && !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(v) ? 'La marca debe tener letras' : ''), attrs: { minlength: 2, maxlength: 50, placeholder: 'Nissan' } },
        { name: 'modelo', label: 'Modelo', required: true, quitar: SOLO.marca, attrs: { maxlength: 50, placeholder: 'Versa' } },
        { name: 'anio', label: 'Año', type: 'number', required: true, mensaje: `Escribe un año entre 1950 y ${anioMax}`, attrs: { min: 1950, max: anioMax, step: 1, placeholder: '2019' } },
        { name: 'placas', label: 'Placas', required: true, ayuda: '5 a 10 letras, números o guiones', mensaje: 'Placas inválidas', quitar: SOLO.placas, mayusculas: true, attrs: { pattern: '[A-Za-z0-9\\-]{5,10}', maxlength: 10, placeholder: 'NAY-123-A' } },
        { name: 'color', label: 'Color', quitar: SOLO.letras, mensaje: 'Solo letras', attrs: { maxlength: 30, placeholder: 'Gris' } },
        { name: 'kilometraje', label: 'Kilometraje', type: 'number', mensaje: 'Entero entre 0 y 2,000,000', attrs: { min: 0, max: 2000000, step: 1, placeholder: '45000' } },
        { name: 'vin', label: 'VIN (número de serie)', completo: true, mensaje: 'El VIN tiene 17 caracteres (sin I, O ni Q)', quitar: SOLO.vin, mayusculas: true, attrs: { pattern: '[A-HJ-NPR-Za-hj-npr-z0-9]{17}', maxlength: 17, placeholder: 'Opcional' } },
    ],
    columnas: [
        { titulo: 'Vehículo', render: (v) => `<strong>${esc(v.marca)} ${esc(v.modelo)}</strong><div class="sub">${v.anio}${v.color ? ` · ${esc(v.color)}` : ''}</div>` },
        { titulo: 'Placas', render: (v) => placa(v.placas) },
        { titulo: 'Cliente', render: (v) => (v.cliente ? `${esc(v.cliente.nombre)}<div class="sub">${esc(v.cliente.telefono)}</div>` : '<span class="sub">—</span>') },
        { titulo: 'Kilometraje', render: (v) => `${fmtNumero(v.kilometraje)} km` },
    ],
    filtros: [
        { name: 'buscar', tipo: 'buscar', placeholder: 'Buscar por placas, marca, modelo o VIN…' },
        { name: 'cliente', tipo: 'select', placeholder: 'Todos los clientes', cargarOpciones: opcionesClientes },
    ],
    orden: [
        { value: '-createdAt', label: 'Más recientes' },
        { value: 'marca,modelo', label: 'Marca (A-Z)' },
        { value: '-anio', label: 'Año (nuevos primero)' },
        { value: 'anio', label: 'Año (antiguos primero)' },
        { value: '-kilometraje', label: 'Mayor kilometraje' },
    ],
    acciones: [{
        texto: 'Historial',
        accion: async (v) => {
            try {
                const ordenes = await api(`/vehiculos/${v._id}/historial`);
                await modal({
                    titulo: `Historial · ${v.marca} ${v.modelo} (${v.placas})`,
                    html: ordenes.length
                        ? `<ul class="lista-simple">${ordenes.map((o) => `
                            <li><span><span class="folio">${esc(o.folio)}</span> ${badge(o.estado, COLOR_ESTADO[o.estado])}
                                <div>${esc(o.descripcion)}</div>
                                <div class="sub">${fmtFecha(o.fechaIngreso)} · ${esc(o.mecanico?.nombre || 'Sin mecánico')}</div></span>
                            <span class="num">${fmtMoneda(o.total)}</span></li>`).join('')}</ul>`
                        : '<p class="sub">Este vehículo todavía no tiene órdenes de servicio.</p>',
                });
            } catch (e) { toast(e.message, 'error'); }
        },
    }],
});
