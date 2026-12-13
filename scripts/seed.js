/**
 * Carga datos de ejemplo en la base de datos.
 *   npm run seed         → solo si la base está vacía
 *   npm run seed:reset   → BORRA las 5 colecciones y vuelve a cargar los datos
 * En los dos casos crea el usuario admin / taller123 si no existe.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const conectarDB = require('../src/config/db');
const Cliente = require('../src/models/Cliente');
const Vehiculo = require('../src/models/Vehiculo');
const Mecanico = require('../src/models/Mecanico');
const Refaccion = require('../src/models/Refaccion');
const OrdenServicio = require('../src/models/OrdenServicio');
const Usuario = require('../src/models/Usuario');

const reset = process.argv.includes('--reset');

/** Crea el usuario de prueba si no existe (usuario: admin, contraseña: taller123). */
async function asegurarUsuario() {
    if (await Usuario.exists({ usuario: 'admin' })) return;
    await Usuario.create({ nombre: 'Administrador', usuario: 'admin', password: 'taller123' });
    console.log('🔑 Usuario creado → usuario: admin  contraseña: taller123');
}

async function main() {
    await conectarDB();
    await asegurarUsuario();

    if (reset) {
        await Promise.all([Cliente, Vehiculo, Mecanico, Refaccion, OrdenServicio].map((M) => M.deleteMany({})));
        console.log('🧹 Colecciones vaciadas');
    } else if (await Cliente.estimatedDocumentCount()) {
        console.log('ℹ️  La base ya tiene datos. Usa "npm run seed:reset" para borrarlos y recargar.');
        return;
    }

    const [juan, maria, roberto, ana] = await Cliente.create([
        { nombre: 'Juan Pérez López', telefono: '3111234567', email: 'juan.perez@gmail.com', direccion: 'Av. México 120, Centro, Tepic' },
        { nombre: 'María Fernanda Ruiz', telefono: '3119876543', email: 'mafer.ruiz@hotmail.com', rfc: 'RUIM900215AB3' },
        { nombre: 'Roberto Sánchez Medina', telefono: '3115558899', direccion: 'Calle Morelos 45, San Juan' },
        { nombre: 'Ana Lucía Torres', telefono: '3112223344', email: 'ana.torres@outlook.com' },
    ]);

    const [versa, hilux, aveo, jetta, crv] = await Vehiculo.create([
        { cliente: juan._id, marca: 'Nissan', modelo: 'Versa', anio: 2019, placas: 'NAY-123-A', color: 'Gris', kilometraje: 68000 },
        { cliente: juan._id, marca: 'Toyota', modelo: 'Hilux', anio: 2021, placas: 'NAY-456-B', color: 'Blanco', kilometraje: 42000 },
        { cliente: maria._id, marca: 'Chevrolet', modelo: 'Aveo', anio: 2016, placas: 'VXA-789-C', color: 'Rojo', kilometraje: 121000 },
        { cliente: roberto._id, marca: 'Volkswagen', modelo: 'Jetta', anio: 2018, placas: 'NAY-321-D', color: 'Negro', kilometraje: 85000 },
        { cliente: ana._id, marca: 'Honda', modelo: 'CR-V', anio: 2020, placas: 'JAL-654-E', color: 'Azul', kilometraje: 39000 },
    ]);

    const [luis, carlos, pedro] = await Mecanico.create([
        { nombre: 'Luis Hernández', telefono: '3110001122', especialidad: 'Motor', fechaIngreso: '2021-03-15T12:00:00' },
        { nombre: 'Carlos Ramírez', telefono: '3110003344', especialidad: 'Frenos', email: 'carlos.taller@gmail.com', fechaIngreso: '2022-08-01T12:00:00' },
        { nombre: 'Pedro Gómez', telefono: '3110005566', especialidad: 'Eléctrico', fechaIngreso: '2023-01-10T12:00:00' },
        { nombre: 'Miguel Ángel Díaz', telefono: '3110007788', especialidad: 'General', activo: false, fechaIngreso: '2019-06-20T12:00:00' },
    ]);

    const [filtroAceite, aceite, balatas, bujia, bateria, amortiguador] = await Refaccion.create([
        { codigo: 'FLT-ACE-01', nombre: 'Filtro de aceite', categoria: 'Filtros', marca: 'Gonher', precio: 120, stock: 25, stockMinimo: 5, proveedor: 'Refaccionaria El Pistón' },
        { codigo: 'ACE-5W30', nombre: 'Aceite sintético 5W-30 (litro)', categoria: 'Lubricantes', marca: 'Mobil', precio: 185, stock: 40, stockMinimo: 10 },
        { codigo: 'BAL-DEL-01', nombre: 'Balatas delanteras', categoria: 'Frenos', marca: 'Brembo', precio: 650, stock: 8, stockMinimo: 4 },
        { codigo: 'BUJ-NGK-01', nombre: 'Bujía de iridio', categoria: 'Motor', marca: 'NGK', precio: 190, stock: 7, stockMinimo: 8 },
        { codigo: 'BAT-LTH-42', nombre: 'Batería 42 meses', categoria: 'Eléctrico', marca: 'LTH', precio: 2300, stock: 2, stockMinimo: 3 },
        { codigo: 'AMO-DEL-01', nombre: 'Amortiguador delantero', categoria: 'Suspensión', marca: 'Monroe', precio: 1450, stock: 6, stockMinimo: 2 },
        { codigo: 'FLT-AIR-01', nombre: 'Filtro de aire', categoria: 'Filtros', marca: 'Fram', precio: 210, stock: 15, stockMinimo: 5 },
    ]);

    // Órdenes de ejemplo (descontando su stock)
    const item = (ref, cantidad) => ({ refaccion: ref._id, nombre: ref.nombre, cantidad, precioUnitario: ref.precio });
    const ordenes = [
        { vehiculo: versa, mecanico: luis, descripcion: 'Servicio de afinación y cambio de aceite', estado: 'Entregada', manoObra: 800, kilometraje: 68000,
          refacciones: [item(filtroAceite, 1), item(aceite, 4), item(bujia, 4)], fechaIngreso: '2026-11-10T12:00:00', fechaEntrega: '2026-11-11T12:00:00' },
        { vehiculo: aveo, mecanico: carlos, descripcion: 'Rechinido al frenar, cambio de balatas', estado: 'Terminada', prioridad: 'Alta', manoObra: 450, kilometraje: 121000,
          refacciones: [item(balatas, 1)], fechaIngreso: '2026-11-18T12:00:00' },
        { vehiculo: jetta, mecanico: pedro, descripcion: 'No enciende por las mañanas', diagnostico: 'Batería sulfatada', estado: 'En proceso', manoObra: 200,
          refacciones: [item(bateria, 1)], fechaIngreso: '2026-11-21T12:00:00' },
        { vehiculo: hilux, mecanico: luis, descripcion: 'Revisión de suspensión delantera', estado: 'Pendiente', prioridad: 'Media', manoObra: 600,
          refacciones: [item(amortiguador, 2)], fechaIngreso: '2026-11-22T12:00:00' },
        { vehiculo: crv, mecanico: carlos, descripcion: 'Cambio de aceite', estado: 'Cancelada', manoObra: 300, refacciones: [], fechaIngreso: '2026-11-15T12:00:00' },
    ];
    for (const o of ordenes) {
        await OrdenServicio.create({ ...o, vehiculo: o.vehiculo._id, cliente: o.vehiculo.cliente, mecanico: o.mecanico._id });
        if (o.estado !== 'Cancelada') {
            for (const it of o.refacciones) await Refaccion.updateOne({ _id: it.refaccion }, { $inc: { stock: -it.cantidad } });
        }
    }

    console.log('✅ Datos de ejemplo cargados: 4 clientes, 5 vehículos, 4 mecánicos, 7 refacciones, 5 órdenes');
}

main()
    .catch((e) => {
        console.error('❌ Error al cargar los datos:', e.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
