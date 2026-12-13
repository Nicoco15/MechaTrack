/* Pantalla: Usuarios (cuentas para entrar al sistema) */
const yo = leerSesion()?.usuario;

iniciarCRUD({
    recurso: 'usuarios',
    titulo: 'Usuarios',
    descripcion: 'Cuentas del personal que puede entrar a MechaTrack. Las contraseñas se guardan cifradas.',
    singular: 'Usuario',
    genero: 'o',
    nombreItem: (u) => u.usuario,
    campos: [
        { name: 'nombre', label: 'Nombre completo', required: true, completo: true, attrs: { minlength: 2, maxlength: 80, placeholder: 'Ej. Rasshid Rodríguez' } },
        {
            name: 'usuario', label: 'Usuario', required: true,
            ayuda: 'Con esto entra. Minúsculas, números, punto o guion.',
            mensaje: 'De 3 a 30 letras minúsculas, números, puntos o guiones',
            attrs: { pattern: '[a-z0-9._\\-]{3,30}', maxlength: 30, autocapitalize: 'off', spellcheck: 'false', placeholder: 'rasshid' },
        },
        {
            name: 'password', label: 'Contraseña', type: 'password',
            ayuda: 'Mínimo 6 caracteres. Al editar, déjala vacía para no cambiarla.',
            mensaje: 'Mínimo 6 caracteres',
            attrs: { minlength: 6, autocomplete: 'new-password' },
        },
    ],
    columnas: [
        {
            titulo: 'Nombre',
            render: (u) => `<strong>${esc(u.nombre)}</strong>${u._id === yo?._id ? ` ${badge('Tú', 'amarillo liso')}` : ''}`,
        },
        { titulo: 'Usuario', render: (u) => `<span class="folio">@${esc(u.usuario)}</span>` },
        { titulo: 'Alta', render: (u) => `<span class="sub">${fmtFecha(u.createdAt)}</span>` },
    ],
    filtros: [
        { name: 'buscar', tipo: 'buscar', placeholder: 'Buscar por nombre o usuario…' },
    ],
    orden: [
        { value: 'nombre', label: 'Nombre (A-Z)' },
        { value: 'usuario', label: 'Usuario (A-Z)' },
        { value: '-createdAt', label: 'Más recientes' },
    ],
});
