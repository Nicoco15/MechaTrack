# 🔧 MechaTrack – Gestor de taller mecánico

Aplicación web para administrar un taller mecánico: **clientes, vehículos, mecánicos, refacciones y órdenes de servicio**.
Backend con **Node.js + Express + Mongoose**, base de datos en **MongoDB Atlas**, frontend en HTML/CSS/JS que consume la API, y despliegue en **Vercel**.

---

## 📦 Tecnologías

| Capa | Herramienta |
|---|---|
| Servidor | Node.js 18+, Express 4, Morgan, CORS |
| Base de datos | MongoDB Atlas + Mongoose 8 |
| Frontend | HTML, CSS y JavaScript (fetch a la API) |
| Pruebas de API | Postman (colección incluida) |
| Despliegue | Vercel |
| Control de versiones | Git + GitHub |

---

## 🗂️ Estructura del proyecto

```
mechatrack/
├── index.js                 # Punto de entrada (local y Vercel)
├── vercel.json              # Configuración de despliegue
├── .env.example             # Plantilla de variables de entorno
├── src/
│   ├── app.js               # Express: middlewares, rutas, errores
│   ├── config/db.js         # Conexión a MongoDB Atlas (MONGO_URI)
│   ├── models/              # Esquemas de Mongoose (5 modelos + Usuario)
│   ├── controllers/         # Lógica de cada recurso (CRUD + consultas)
│   ├── routes/index.js      # Rutas REST
│   └── utils/               # Manejo de errores, filtros, validaciones y login (auth.js)
├── public/                  # Frontend (6 pantallas)
│   ├── index.html           # Panel / dashboard
│   ├── ordenes.html  clientes.html  vehiculos.html  mecanicos.html  refacciones.html
│   ├── css/styles.css
│   └── js/                  # comun.js, crud.js y paginas/*.js
├── scripts/seed.js          # Datos de ejemplo
└── postman/MechaTrack.postman_collection.json
```

---

## 🧩 Modelo de datos

```
Cliente 1 ──< N Vehiculo 1 ──< N OrdenServicio >── N 1 Mecanico
                                     │
                                     └── refacciones[] ──> Refaccion (descuenta stock)
```

| Modelo | Campos principales | Validaciones / relaciones |
|---|---|---|
| **Cliente** | nombre, telefono, email, direccion, rfc | teléfono de 10 dígitos, email y RFC con formato, email único |
| **Vehiculo** | cliente, marca, modelo, anio, placas, color, kilometraje, vin | `ref: Cliente`, placas únicas, año entre 1950 y el próximo año, VIN de 17 caracteres |
| **Mecanico** | nombre, telefono, email, especialidad, activo, fechaIngreso | especialidad con `enum`, solo los activos reciben órdenes |
| **Refaccion** | codigo, nombre, categoria, marca, precio, stock, stockMinimo, proveedor | código único, `enum` de categoría, stock entero ≥ 0, virtual `bajoStock` |
| **OrdenServicio** | folio, cliente, vehiculo, mecanico, descripcion, diagnostico, estado, prioridad, refacciones[], manoObra, total, fechas | `ref` a Cliente, Vehiculo, Mecanico y Refaccion, folio y totales automáticos, `enum` de estado y prioridad |

**Reglas de negocio**
- Al crear una orden se valida y **se descuenta el stock**. Si no alcanza, la API responde `409`.
- Al editar las refacciones de una orden se ajusta el inventario. Al **cancelarla**, las piezas regresan al stock.
- Las órdenes *Entregadas* o *Canceladas* ya no se pueden modificar.
- No se pueden borrar registros que otros usan: un cliente con vehículos, un vehículo con historial, un mecánico con órdenes o una refacción ya usada. En esos casos la API responde `409` con el motivo.

---

## 🚀 Instalación local

1. Clona el repositorio e instala las dependencias:
   ```bash
   git clone https://github.com/TU_USUARIO/mechatrack.git
   cd mechatrack
   npm install
   ```
2. Crea tu archivo de entorno:
   ```bash
   cp .env.example .env
   ```
   Edita `.env` y pon tu `MONGO_URI` de Atlas.
3. (Opcional) Carga datos de ejemplo:
   ```bash
   npm run seed          # solo si la base está vacía
   npm run seed:reset    # borra todo y vuelve a cargar
   ```
4. Inicia el servidor:
   ```bash
   npm run dev           # con nodemon
   ```
   Abre **http://localhost:3000**.

> Si al conectar aparece `querySrv EBADRESP`, descomenta `DNS_SERVERS=8.8.8.8,1.1.1.1` en tu `.env`.

---

## ☁️ Despliegue en Vercel

1. Sube el proyecto a GitHub. **No subas el archivo `.env`**; ya está en `.gitignore`.
2. En Vercel: **Add New → Project** e importa el repositorio.
3. En **Settings → Environment Variables** agrega `MONGO_URI` con tu cadena de Atlas y `JWT_SECRET` con una frase larga y secreta (la usa el login).
4. En MongoDB Atlas, en **Network Access**, permite `0.0.0.0/0`, porque Vercel no tiene una IP fija.
5. Haz deploy. Cada `git push` a la rama principal vuelve a desplegar el proyecto.

---

## 🔑 Inicio de sesión

Todas las pantallas y todas las rutas de la API (menos `GET /api` y `POST /api/auth/login`) piden sesión.

- Usuario de prueba: **admin** / **taller123** (lo crea `npm run seed`).
- Crear otro usuario: desde la pantalla **Usuarios** del sistema, o en la terminal con `npm run usuario -- "Nombre Completo" usuario contraseña`.
- CRUD de usuarios: `GET/POST /api/usuarios`, `GET/PUT/DELETE /api/usuarios/:id`. La contraseña nunca se regresa; al editar, si `password` viene vacío no se cambia. No puedes borrar tu propia cuenta ni la última que queda (409).
- `POST /api/auth/login` con `{ "usuario": "admin", "password": "taller123" }` regresa un **token JWT** que dura 8 horas.
- Las demás peticiones mandan el encabezado `Authorization: Bearer <token>`. Sin token responden **401**.
- La contraseña se guarda cifrada con **bcrypt** (modelo `Usuario`, colección `usuarios`).

## 📡 API REST

Base: `http://localhost:3000/api` o `https://TU-PROYECTO.vercel.app/api`

| Recurso | GET (lista) | GET /:id | POST | PUT /:id | DELETE /:id | Extras |
|---|---|---|---|---|---|---|
| `/clientes` | ✅ | ✅ | ✅ | ✅ | ✅ | `GET /:id/vehiculos` |
| `/vehiculos` | ✅ | ✅ | ✅ | ✅ | ✅ | `GET /:id/historial` |
| `/mecanicos` | ✅ | ✅ | ✅ | ✅ | ✅ | `GET /:id/ordenes` |
| `/refacciones` | ✅ | ✅ | ✅ | ✅ | ✅ | `GET /bajo-stock`, `PATCH /:id/stock` |
| `/ordenes` | ✅ | ✅ | ✅ | ✅ | ✅ | `GET /resumen`, `PATCH /:id/estado` |
| `/catalogos` | ✅ | | | | | valores de los `enum` |

### Consultas: filtros, ordenamiento y proyección

Todas las listas aceptan estos parámetros:

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `ordenar` | `?ordenar=-precio,nombre` | Ordena; el `-` indica orden descendente |
| `campos` | `?campos=nombre,telefono` | Proyección: devuelve solo esos campos |
| `limite`, `pagina` | `?limite=10&pagina=2` | Paginación (el total viene en el header `X-Total-Count`) |
| `buscar` | `?buscar=nissan` | Búsqueda de texto, sin distinguir mayúsculas |

Filtros por recurso:

- **Vehículos:** `cliente`, `marca`, `anioMin`, `anioMax`
- **Mecánicos:** `especialidad`, `activo=true|false`
- **Refacciones:** `categoria`, `bajoStock=true`, `precioMin`, `precioMax`
- **Órdenes:** `estado`, `prioridad`, `mecanico`, `cliente`, `vehiculo`, `desde`, `hasta` (fechas)

Ejemplos:
```
GET /api/refacciones?categoria=Filtros&precioMax=500&ordenar=-precio
GET /api/ordenes?estado=Pendiente&desde=2026-11-01&hasta=2026-11-30
GET /api/clientes?buscar=juan&campos=nombre,telefono
GET /api/ordenes/resumen     ← agregaciones ($group, $lookup) para el dashboard
```

### Códigos HTTP

| Código | Cuándo |
|---|---|
| `200` | Consulta, actualización o eliminación correctas |
| `201` | Registro creado |
| `400` | Datos inválidos, ID mal formado o JSON incorrecto. Incluye `errores: [{campo, mensaje}]` |
| `404` | El registro o la ruta no existen |
| `409` | Conflicto: registro duplicado, stock insuficiente, borrado bloqueado u orden cerrada |
| `500` / `503` | Error inesperado o sin conexión a la base de datos |

---

## 🧪 Postman

1. En Postman ve a **Import** y elige `postman/MechaTrack.postman_collection.json`.
2. En las variables de la colección, cambia `base_url` a `http://localhost:3000` o a tu URL de Vercel.
3. Corre primero **00. Login**: inicia sesión con admin / taller123 y guarda el token en `{{token}}`; toda la colección lo manda como *Bearer Token*.
4. Ejecuta las carpetas en orden (0 → 6). Las peticiones **Crear** guardan el `_id` automáticamente (`cliente_id`, `vehiculo_id`, …), así que las demás funcionan sin copiar IDs a mano.
5. La colección también incluye casos de error a propósito (400, 401, 409) para demostrar el manejo de estados.

---

## 🖥️ Pantallas del frontend

| Pantalla | Qué permite |
|---|---|
| **Inicio** | KPIs, órdenes recientes, órdenes por estado, refacciones por resurtir, mecánicos con más órdenes |
| **Órdenes** | Tablero tipo kanban: cada orden es un ticket que se arrastra entre etapas (Pendiente → En proceso → Terminada → Entregada). También tiene vista de lista, filtros por mecánico y fechas, y un formulario lateral con refacciones y total en vivo |
| **Clientes** | CRUD, búsqueda y ver sus vehículos |
| **Vehículos** | CRUD, filtro por cliente y ver su historial de servicios |
| **Mecánicos** | CRUD, filtro por especialidad y por activo, ver sus órdenes |
| **Refacciones** | CRUD, filtro de bajo stock y ajuste de stock (entrada y salida) |

Los formularios se abren en un panel lateral. En todas las pantallas hay validación visual por campo, mensajes de éxito y error, confirmación antes de eliminar, formularios que se limpian al guardar y actualizaciones sin recargar la página.

---

## 👥 Trabajo en equipo (GitHub)

La rúbrica pide **al menos 5 commits por integrante**. Una forma de repartir el trabajo:

| Integrante | Parte |
|---|---|
| 1 | Modelos `Cliente` y `Vehiculo`, sus controladores y pantallas |
| 2 | `Mecanico` y `Refaccion`, sus controladores y pantallas |
| 3 | `OrdenServicio`: lógica de stock y pantalla de órdenes |
| 4 | Dashboard, estilos, colección de Postman, README y despliegue en Vercel |

Usa mensajes de commit descriptivos, por ejemplo: `feat: validación de stock al crear orden`, `fix: placas en mayúsculas`, `docs: rutas en README`.
