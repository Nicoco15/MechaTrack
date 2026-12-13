/* Pantalla: Refacciones (inventario) */
const categorias = async () => (await catalogos()).categorias;

iniciarCRUD({
    recurso: 'refacciones',
    titulo: 'Refacciones',
    descripcion: 'Inventario de piezas. Las órdenes de servicio descuentan el stock automáticamente.',
    singular: 'Refacción',
    genero: 'a',
    nombreItem: (r) => `${r.codigo} · ${r.nombre}`,
    campos: [
        { name: 'codigo', label: 'Código', required: true, ayuda: '3 a 20 letras, números o guiones', mensaje: 'Código inválido', quitar: SOLO.placas, mayusculas: true, attrs: { pattern: '[A-Za-z0-9\\-]{3,20}', maxlength: 20, placeholder: 'FLT-ACE-01' } },
        { name: 'categoria', label: 'Categoría', type: 'select', required: true, cargarOpciones: categorias },
        { name: 'nombre', label: 'Nombre', required: true, completo: true, mensaje: 'Mínimo 3 caracteres', validar: (v) => (v && !/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(v) ? 'El nombre debe tener letras' : ''), attrs: { minlength: 3, maxlength: 100, placeholder: 'Filtro de aceite' } },
        { name: 'marca', label: 'Marca', quitar: SOLO.marca, attrs: { maxlength: 50, placeholder: 'Opcional' } },
        { name: 'precio', label: 'Precio unitario ($)', type: 'number', required: true, mensaje: 'Entre 0 y 1,000,000, con máximo 2 decimales', attrs: { min: 0, max: 1000000, step: '0.01', placeholder: '120.00' } },
        { name: 'stock', label: 'Stock', type: 'number', required: true, mensaje: 'Entero entre 0 y 100,000', attrs: { min: 0, max: 100000, step: 1, placeholder: '10' } },
        { name: 'stockMinimo', label: 'Stock mínimo', type: 'number', defecto: 5, mensaje: 'Entero entre 0 y 100,000', attrs: { min: 0, max: 100000, step: 1 } },
        { name: 'proveedor', label: 'Proveedor', completo: true, attrs: { maxlength: 100, placeholder: 'Opcional' } },
    ],
    columnas: [
        { titulo: 'Código', render: (r) => `<span class="folio">${esc(r.codigo)}</span>` },
        { titulo: 'Refacción', render: (r) => `<strong>${esc(r.nombre)}</strong><div class="sub">${[r.marca, r.proveedor].filter(Boolean).map(esc).join(' · ') || '—'}</div>` },
        { titulo: 'Categoría', render: (r) => esc(r.categoria) },
        { titulo: 'Precio', render: (r) => `<span class="num">${fmtMoneda(r.precio)}</span>` },
        { titulo: 'Stock', render: (r) => `<div style="display:flex;align-items:center;gap:10px"><span class="num" style="min-width:2ch">${r.stock}</span>${r.bajoStock ? badge('Resurtir', 'rojo') : ''}</div><div class="sub">mínimo ${r.stockMinimo}</div>` },
    ],
    filtros: [
        { name: 'buscar', tipo: 'buscar', placeholder: 'Buscar por código, nombre, marca o proveedor…' },
        { name: 'categoria', tipo: 'select', placeholder: 'Todas las categorías', cargarOpciones: categorias },
        { name: 'bajoStock', tipo: 'select', placeholder: 'Todo el inventario', opciones: [{ value: 'true', label: 'Solo bajo stock' }] },
    ],
    orden: [
        { value: 'nombre', label: 'Nombre (A-Z)' },
        { value: 'stock', label: 'Menor stock' },
        { value: '-precio', label: 'Precio (mayor)' },
        { value: 'precio', label: 'Precio (menor)' },
    ],
    acciones: [{
        texto: '± Stock',
        accion: async (r, recargar) => {
            const valor = await modal({
                titulo: `Ajustar stock · ${r.nombre}`,
                html: `<p class="sub">Stock actual: <strong>${r.stock}</strong>. Usa un número positivo para una entrada o negativo para una salida.</p>
                       <div class="campo"><label for="cantidad-stock">Cantidad</label>
                       <input type="number" id="cantidad-stock" step="1" value="10"></div>`,
                botones: [
                    { texto: 'Cancelar', clase: 'secundario', valor: null },
                    { texto: 'Aplicar', clase: 'primario', valor: (d) => d.querySelector('#cantidad-stock').value },
                ],
                alAbrir: (d) => d.querySelector('#cantidad-stock').select(),
            });
            if (valor === null) return;
            const cantidad = Number(valor);
            if (!Number.isInteger(cantidad) || cantidad === 0) return toast('Escribe un número entero distinto de 0', 'error');
            try {
                const act = await api(`/refacciones/${r._id}/stock`, { method: 'PATCH', body: { cantidad } });
                toast(`Stock de ${act.nombre} actualizado: ${act.stock} pieza(s)`, 'exito');
                await recargar();
            } catch (e) { toast(e.message, 'error'); }
        },
    }],
});
