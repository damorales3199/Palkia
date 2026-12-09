# Sistema de parqueadero

Estructura inicial para una aplicación web con Pug, HTML, CSS, Bootstrap y JavaScript en el frontend; Node.js y Express en el backend; y MariaDB/MySQL como base de datos.

## Requisitos

- Node.js y npm.
- XAMPP con el servicio MySQL iniciado.

## Preparar el proyecto

1. Inicia el servicio **MySQL** desde el panel de XAMPP.
2. En phpMyAdmin, crea y selecciona una base llamada `parqueaderodb`.
3. Si es una base nueva, importa `backend/database/schema.sql`. No vuelvas a importar el volcado sobre una base que ya contiene datos.
4. Ejecuta una vez `backend/database/migrations/001-add-auth-fields.sql` sobre `parqueaderodb`. La migración conserva los datos y añade los campos requeridos para registro.
5. Ejecuta también `backend/database/migrations/002-role-permissions.sql` sobre `parqueaderodb` para crear los roles y permisos de los paneles.
6. En bases existentes, respalda la base y revisa `backend/database/migrations/003-reservation-vehicles.sql`, `backend/database/migrations/004-account-recovery.sql`, `backend/database/migrations/005-link-reservations-to-access.sql` y `backend/database/migrations/006-vehicle-make-model.sql`. Aplícalas una sola vez cuando hayas confirmado el esquema y los datos; no importes otra vez `schema.sql` sobre una base en uso. Añaden la relación reserva-vehículo, recuperación de contraseña, vínculo entre reservas e ingresos y los campos de marca y modelo.
7. Desde PowerShell, abre la carpeta `backend` y ejecuta:

```powershell
Copy-Item .env.example .env
npm.cmd install
```

Edita `backend/.env` con las credenciales locales de MySQL. Genera un secreto de sesión con:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copia el resultado en `SESSION_SECRET`. No compartas ni subas `backend/.env`.

## Ejecutar

Desde `backend`:

```powershell
npm.cmd start
```

Abre <http://localhost:3000>.

## Sitio público

La información comercial está separada en páginas para que la portada no concentre todo el contenido:

- `/` presenta Palkia Unova y enlaza a las páginas principales.
- `/empresa` describe la propuesta y los principios de la empresa.
- `/servicios` explica el parqueo para autos y motos, reservas, control de accesos y tarifas.

En `/servicios`, selecciona cualquiera de las cuatro tarjetas para desplegar su explicación. La navegación y el pie de página permiten cambiar entre páginas; el acceso y registro siguen disponibles desde cualquiera de ellas.

## Formularios de cuenta

El botón **Iniciar sesión** abre los formularios conectados a MariaDB. El registro valida nombre completo (2–80 caracteres), correo (máximo 254), teléfono (7–15 dígitos), tipo de documento y contraseña (10–128 caracteres), tanto en el navegador como en el servidor.

Las contraseñas se guardan usando `scrypt`; las sesiones se almacenan en MariaDB y usan una cookie `HttpOnly`. La API ofrece registro, inicio/cierre de sesión y consulta de sesión actual. El servidor no iniciará si MySQL está detenido, la base no está preparada o falta configurar `SESSION_SECRET`.

La opción **¿Olvidaste tu contraseña?** envía un enlace de un solo uso, válido por 30 minutos. Para activarla, configura en `backend/.env` `APP_BASE_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM`. Usa credenciales SMTP locales/privadas fuera del código; en producción `APP_BASE_URL` debe usar HTTPS. Sin SMTP válido, el formulario muestra un error de configuración en vez de indicar que el correo se envió.

## Paneles y roles

Al iniciar sesión, cada cuenta se dirige a su panel: Cliente, Operador/Cajero, Vigilante, Supervisor o Administrador. Cada módulo tiene una ruta propia y el servidor vuelve a validar el estado, rol y permiso antes de mostrarlo. Los formularios operativos registran vehículos, reservas, entradas y salidas, incidentes, tarifas y parqueaderos; la administración permite crear cuentas y asignar rol/estado.

La ruta `/roles` permite explorar una vista demostrativa tipo dashboard para Cliente, Operador, Vigilante y Administrador, sin iniciar sesión. Sus métricas y tablas son datos ilustrativos; las rutas operativas reales siguen requiriendo una cuenta con el permiso correspondiente. El panel Supervisor sigue disponible para cuentas autorizadas, aunque ya no se ofrece en la vista pública de perfiles.

El registro público crea cuentas de Cliente. En «Mis vehículos» se guardan placa, tipo, marca y modelo para automóviles y motocicletas. Para asignar el primer administrador, crea primero esa cuenta y luego, desde `backend`, ejecuta el comando local indicando su correo:

```powershell
npm.cmd run promote-admin -- correo@ejemplo.com
```

El comando modifica únicamente el rol de la cuenta indicada. Úsalo solo en un entorno local confiable; una vez iniciado el sistema, el administrador puede crear cuentas de personal y gestionar sus roles/estados desde `/administrador/usuarios`.

Las reservas existentes solo guardan fecha y hora de llegada; se impide repetir el mismo espacio y minuto, pero no se calculan intervalos ni duración. Cuando el ingreso se registra en el minuto reservado para el mismo vehículo, parqueadero y espacio, queda vinculado y la reserva pasa a `utilizada`. El cobro actual redondea hacia arriba cada hora iniciada y registra el método de pago indicado; no se conecta a una pasarela ni procesa pagos externos. Configura primero tarifas por hora para cada tipo de vehículo.

## Operación segura

- Antes de ejecutar migraciones sobre una base existente, crea y verifica un respaldo. Prueba las migraciones 003, 004, 005 y 006 primero en una copia de la base; nunca vuelvas a importar `schema.sql` sobre datos de producción.
- En producción usa HTTPS y define `NODE_ENV=production`, `APP_BASE_URL` con `https://`, un `SESSION_SECRET` aleatorio y exclusivo, y credenciales MariaDB/SMTP mediante variables de entorno protegidas. Si TLS termina en un proxy inverso, configura Express para confiar solo en los saltos de proxy controlados; no habilites confianza indiscriminada. No guardes secretos en Git ni los incluyas en capturas o registros.
- Programa respaldos periódicos de MariaDB y comprueba periódicamente que se puedan restaurar. Las migraciones no se ejecutan automáticamente al iniciar el servidor.
- Revisa los registros del proceso y del proveedor SMTP, protege el acceso a ellos y configura alertas de disponibilidad. No se ha realizado un despliegue ni se ha probado un proveedor SMTP real.

## Estructura

```text
sistema-parqueadero/
├── frontend/
│   ├── public/
│   │   ├── assets/
│   │   ├── css/
│   │   ├── img/
│   │   └── js/
│   │       └── auth.js
│   └── views/
│       ├── admin/
│       ├── cliente/
│       ├── layouts/
│       ├── pages/
│       │   ├── company.pug
│       │   ├── home.pug
│       │   └── services.pug
│       └── partials/
│           ├── auth-dialog.pug
│           ├── site-footer.pug
│           └── site-header.pug
├── backend/
│   ├── src/
│   │   ├── api/
│   │   │   ├── controllers/
│   │   │   └── routes/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── scripts/
│   │   ├── services/
│   │   ├── utils/
│   │   └── web.routes.js
│   ├── .env.example
│   └── package.json
└── README.md
```

Las credenciales locales van en `backend/.env`, que no se debe compartir ni subir al repositorio. La conexión de base de datos se centraliza en `backend/src/config/database.js`; los modelos usan consultas parametrizadas para leer la información de los paneles.
