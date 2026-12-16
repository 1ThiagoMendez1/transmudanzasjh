# Operación y Dokploy

## Despliegue

1. Crea un servicio Docker Compose en Dokploy con repositorio `1ThiagoMendez1/transmudanzasjh`, rama `codex/postgresql-redis-compose` y ruta `./compose.dokploy.yaml`.
2. Usa Docker Compose, activa el aislamiento de red y configura el dominio en el servicio `proxy`, puerto interno 80. Configura DNS y HTTPS en Dokploy.
3. En Environment agrega `POSTGRES_PASSWORD`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `SESSION_SECRET`, `APP_URL`, `COOKIE_SECURE=true` y `APP_ENV=production`. Usa secretos aleatorios distintos de al menos 32 bytes. Las dos claves S3 deben ser hexadecimales, por ejemplo generadas con `openssl rand -hex 32`. `APP_URL` debe ser el origen HTTPS exacto, sin barra final. `GEMINI_API_KEY` y `GEMINI_MODEL` son opcionales.
4. Despliega y revisa el resultado de `migrate`, la salud de `app` y `proxy` y la ruta `/api/health`. Crea el administrador siguiendo el procedimiento del README desde un entorno privado con acceso al proyecto Compose.
5. Conserva el nombre del proyecto, los volúmenes y los secretos en cada actualización. Cambiar la contraseña en Environment por sí sola no cambia las credenciales de PostgreSQL ya inicializadas.

El Compose de Dokploy no publica puertos del host. La variante local usa loopback. Si cambias `compose.yaml`, ejecuta `node scripts/sync-dokploy.mjs` y versiona ambos archivos.

## Servicios y datos

- PostgreSQL usa el volumen `db`. Las migraciones SQL se aplican en transacciones y verifican su SHA-256.
- Redis persiste en `cache` y mantiene sesiones y límites de solicitudes.
- SeaweedFS mantiene objetos y metadatos en `files`. Los archivos se autorizan desde la aplicación.
- Realiza respaldos de PostgreSQL, archivos, metadatos y configuración. Prueba su restauración en un entorno separado. Un solo VPS carece de redundancia.
- La base inicia vacía. Para recuperar datos de Supabase se requiere una exportación y conciliación independiente.

## Pruebas aisladas

Desde el checkout, verifica que 18081 esté libre. El entorno QA y sus volúmenes son independientes del stack operativo. Las pruebas comprueban el puerto, la marca `APP_ENV=test` y la identidad del volumen de PostgreSQL antes de crear fixtures sintéticos.

```sh
npm ci
node scripts/setup-env.mjs .env.test
docker compose --env-file .env.test -p transmudanzasjh-qa up -d --build --wait --wait-timeout 180
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
```

El Dockerfile compila en modo producción y comprueba los tipos. Usa `npx playwright install --with-deps chromium` en una máquina de pruebas que necesite bibliotecas del sistema. También puedes indicar `PLAYWRIGHT_CHROMIUM_EXECUTABLE` para un Chromium ya instalado. Para detener QA y conservar sus volúmenes, usa `docker compose --env-file .env.test -p transmudanzasjh-qa stop`.
