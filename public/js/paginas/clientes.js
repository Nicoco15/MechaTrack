/* Pantalla: Clientes */
iniciarCRUD({
    recurso: 'clientes',
    titulo: 'Clientes',
    descripcion: 'Registra a los dueños de los vehículos que atiende el taller.',
    singular: 'Cliente',
    genero: 'o',
    nombreItem: (c) => c.nombre,
    campos: [
        { name: 'nombre', label: 'Nombre completo', required: true, completo: true, quitar: SOLO.nombre, mensaje: MSJ_NOMBRE, attrs: { minlength: 3, maxlength: 100, pattern: PATRON_NOMBRE, placeholder: 'Ej. Juan Pérez López' } },
        { name: 'telefono', label: 'Teléfono', type: 'tel', required: true, ayuda: '10 dígitos, sin espacios', mensaje: 'Escribe 10 dígitos', quitar: SOLO.digitos, attrs: { pattern: '\\d{10}', maxlength: 10, inputmode: 'numeric', placeholder: '3111234567' } },
        { name: 'email', label: 'Correo', type: 'email', mensaje: 'Escribe un correo válido, por ejemplo nombre@gmail.com', minusculas: true, quitar: /\s/g, attrs: { maxlength: 100, pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}', placeholder: 'correo@ejemplo.com' } },
        { name: 'rfc', label: 'RFC', mensaje: 'Formato de RFC inválido (ej. PELJ800101AB1)', quitar: SOLO.rfc, mayusculas: true, attrs: { maxlength: 13, pattern: '[A-Za-zÑñ&]{3,4}[0-9]{6}[A-Za-z0-9]{3}', placeholder: 'Opcional' } },
        { name: 'direccion', label: 'Dirección', type: 'textarea', completo: true, attrs: { minlength: 5, maxlength: 200, rows: 2, placeholder: 'Calle, número, colonia' } },
    ],
    columnas: [
        { titulo: 'Cliente', render: (c) => `<strong>${esc(c.nombre)}</strong><div class="sub">${esc(c.email || 'Sin correo')}</div>` },
        { titulo: 'Teléfono', render: (c) => esc(c.telefono) },
        { titulo: 'RFC', render: (c) => (c.rfc ? esc(c.rfc) : '<span class="sub">—</span>') },
        { titulo: 'Registro', render: (c) => `<span class="sub">${fmtFecha(c.createdAt)}</span>` },
    ],
    filtros: [{ name: 'buscar', tipo: 'buscar', placeholder: 'Buscar por nombre, correo, teléfono o RFC…' }],
    orden: [
        { value: 'nombre', label: 'Nombre (A-Z)' },
        { value: '-nombre', label: 'Nombre (Z-A)' },
        { value: '-createdAt', label: 'Más recientes' },
    ],
    acciones: [{
        texto: 'Vehículos',
        accion: async (cliente) => {
            try {
                const vehiculos = await api(`/clientes/${cliente._id}/vehiculos`);
                await modal({
                    titulo: `Vehículos de ${cliente.nombre}`,
                    html: vehiculos.length
                        ? `<ul class="lista-simple">${vehiculos.map((v) => `
                            <li><span><strong>${esc(v.marca)} ${esc(v.modelo)}</strong> <span class="sub">${v.anio}</span></span>
                            ${placa(v.placas)}</li>`).join('')}</ul>`
                        : '<p class="sub">Este cliente aún no tiene vehículos registrados.</p>',
                });
            } catch (e) { toast(e.message, 'error'); }
        },
    }],
});
