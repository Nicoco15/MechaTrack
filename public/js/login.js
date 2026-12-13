/* Pantalla de entrada: inicia sesión y guarda el token */
const form = document.getElementById('form-entrada');
const error = document.getElementById('error-entrada');
const destino = new URLSearchParams(location.search).get('volver') || 'index.html';
// Solo se permite regresar a una pantalla de este mismo sitio
const volverA = /^[a-z]+\.html([?#].*)?$/i.test(destino) && !destino.startsWith('login.html') ? destino : 'index.html';

if (leerSesion()?.token) location.replace(volverA);

document.getElementById('fecha-hoy').textContent = new Date().toLocaleDateString('es-MX', {
    weekday: 'long', day: 'numeric', month: 'long',
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(form));
    if (!datos.usuario.trim() || !datos.password) {
        error.textContent = 'Escribe tu usuario y tu contraseña';
        return;
    }
    const boton = form.querySelector('button');
    boton.disabled = true;
    boton.textContent = 'Checando…';
    error.textContent = '';
    try {
        const sesion = await api('/auth/login', { method: 'POST', body: datos });
        guardarSesion(sesion);
        location.replace(volverA);
    } catch (err) {
        error.textContent = err.message;
        form.password.value = '';
        form.password.focus();
        boton.disabled = false;
        boton.textContent = 'Checar entrada';
    }
});
