/* Pantalla: Mecánicos */
const especialidades = async () => (await catalogos()).especialidades;

iniciarCRUD({
    recurso: 'mecanicos',
    titulo: 'Mecánicos',
    descripcion: 'Personal del taller al que se le asignan las órdenes de servicio.',
    singular: 'Mecánico',
    genero: 'o',
    nombreItem: (m) => m.nombre,
    campos: [
        { name: 'nombre', label: 'Nombre completo', required: true, completo: true, quitar: SOLO.nombre, mensaje: MSJ_NOMBRE, attrs: { minlength: 3, maxlength: 100, pattern: PATRON_NOMBRE, placeholder: 'Ej. Luis Hernández' } },
        { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, ayuda: '10 dígitos', mensaje: 'Escribe 10 dígitos', quitar: SOLO.digitos, attrs: { pattern: '\\d{10}', maxlength: 10, inputmode: 'numeric', placeholder: '3111234567' } },
        { name: 'email', label: 'Correo', type: 'email', mensaje: 'Escribe un correo válido, por ejemplo nombre@gmail.com', minusculas: true, quitar: /\s/g, attrs: { maxlength: 100, pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}', placeholder: 'Opcional' } },
        { name: 'especialidad', label: 'Especialidad', type: 'select', required: true, cargarOpciones: especialidades },
        { name: 'fechaIngreso', label: 'Fecha de ingreso', type: 'date', mensaje: 'No puede ser una fecha futura', attrs: { min: '1970-01-01', max: hoyISO() } },
        { name: 'activo', label: 'Activo (puede recibir órdenes)', type: 'checkbox', defecto: true, completo: true },
    ],
    columnas: [
        { titulo: 'Mecánico', render: (m) => `<strong>${esc(m.nombre)}</strong><div class="sub">${esc(m.email || 'Sin correo')}</div>` },
        { titulo: 'Especialidad', render: (m) => badge(m.especialidad, 'azul liso') },
        { titulo: 'Teléfono', render: (m) => esc(m.telefono) },
        { titulo: 'Estado', render: (m) => (m.activo ? badge('Activo', 'verde') : badge('Inactivo', 'gris')) },
        { titulo: 'Ingreso', render: (m) => `<span class="sub">${fmtFecha(m.fechaIngreso)}</span>` },
    ],
    filtros: [
        { name: 'buscar', tipo: 'buscar', placeholder: 'Buscar por nombre, correo o teléfono…' },
        { name: 'especialidad', tipo: 'select', placeholder: 'Todas las especialidades', cargarOpciones: especialidades },
        { name: 'activo', tipo: 'select', placeholder: 'Activos e inactivos', opciones: [{ value: 'true', label: 'Solo activos' }, { value: 'false', label: 'Solo inactivos' }] },
    ],
    orden: [
        { value: 'nombre', label: 'Nombre (A-Z)' },
        { value: 'especialidad,nombre', label: 'Especialidad' },
        { value: 'fechaIngreso', label: 'Antigüedad' },
    ],
    acciones: [{
        texto: 'Órdenes',
        accion: async (m) => {
            try {
                const ordenes = await api(`/mecanicos/${m._id}/ordenes`);
                await modal({
                    titulo: `Órdenes asignadas a ${m.nombre}`,
                    html: ordenes.length
                        ? `<ul class="lista-simple">${ordenes.map((o) => `
                            <li><span><span class="folio">${esc(o.folio)}</span> ${badge(o.estado, COLOR_ESTADO[o.estado])}
                                <div>${esc(o.descripcion)}</div>
                                <div class="sub">${o.vehiculo ? `${esc(o.vehiculo.marca)} ${esc(o.vehiculo.modelo)} · ${esc(o.vehiculo.placas)}` : ''}</div></span>
                            <span class="num">${fmtMoneda(o.total)}</span></li>`).join('')}</ul>`
                        : '<p class="sub">No tiene órdenes asignadas.</p>',
                });
            } catch (e) { toast(e.message, 'error'); }
        },
    }],
});
