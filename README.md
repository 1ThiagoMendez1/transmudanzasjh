# Transmudanzas JH

Aplicación Next.js para cotizaciones, portal de clientes, personal, despacho, rutas y gastos. PostgreSQL almacena los registros, Redis mantiene sesiones, límites y la caché del reporte, y SeaweedFS guarda evidencias privadas. Caddy publica la aplicación en loopback.

## Arranque local

Requiere Docker con Compose, Node 24.22.1 y npm. Desde la raíz del checkout:

```sh
npm ci
npm run setup:env
docker compose up -d --build --wait --wait-timeout 180
docker compose ps -a
curl --fail http://127.0.0.1:8080/api/health
```

Abre http://127.0.0.1:8080 en el equipo que ejecuta Docker. El origen debe coincidir exactamente con `APP_URL`. Para iniciar sesión, abre `/login`. El portal está en `/portal-cliente`. `setup:env` crea un archivo privado con secretos aleatorios únicamente si falta. Conserva los secretos de una instalación existente.

## Administrador inicial

El comando de administración recibe `ADMIN_EMAIL`, `ADMIN_PASSWORD` y opcionalmente `ADMIN_NAME`. La contraseña requiere al menos 12 caracteres y admite hasta 72 bytes. En una terminal privada de Bash:

```bash
read -rp 'Correo de administración: ' ADMIN_EMAIL
read -rsp 'Contraseña: ' ADMIN_PASSWORD
echo
export ADMIN_EMAIL ADMIN_PASSWORD
docker compose run --rm --no-deps -e ADMIN_EMAIL -e ADMIN_PASSWORD migrate node scripts/create-admin.mjs
unset ADMIN_EMAIL ADMIN_PASSWORD
```

Para un proyecto Compose nombrado, usa el mismo `-p` que en el despliegue. El comando falla si el correo ya existe. Para conductores, crea la cuenta desde **Usuarios** o desde el registro de **Personal**. Despacho muestra las cuentas activas con rol conductor. Las rutas se vinculan al ID de esa cuenta.

## Operación y validación

Consulta [Operación y Dokploy](docs/operations.md) para configurar el Compose existente, ejecutar las pruebas aisladas y verificar la persistencia. La base inicia vacía. Recuperar el historial de Supabase requiere una exportación real y un proceso posterior de importación y conciliación. Gemini es opcional y recibe la clave exclusivamente en el servidor.
