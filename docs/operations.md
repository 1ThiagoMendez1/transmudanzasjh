# Operación

## Compose existente de Dokploy

1. En el VPS `vmi3552115`, abre el Compose **transmudanzasjh-transmudanzasjh-zlkk72**. Conserva su nombre y su servidor para reutilizar los volúmenes de ese proyecto.
2. En **General → Source**, elige **GitHub** y selecciona la cuenta con acceso a `1ThiagoMendez1/transmudanzasjh`, rama `codex/postgresql-redis-compose`, ruta **./compose.yaml**. Como alternativa, el proveedor **Git** acepta `https://github.com/1ThiagoMendez1/transmudanzasjh.git` con la misma rama y ruta. Guarda.
3. En **Environment**, carga de manera privada los pares de `/workspace/transmudanzasjh/.env` correspondientes al despliegue. Conserva exactamente los valores existentes de PostgreSQL, S3 y sesión. No uses el archivo de QA. Los nombres están en `.env.example`. El archivo del checkout y el entorno guardado de Dokploy son independientes.
4. Para uso local conserva `PROXY_PORT=8080`, `APP_URL=http://127.0.0.1:8080`, `APP_ENV=production` y `COOKIE_SECURE=false`. Solo el servicio `proxy` publica un puerto del host en loopback. Desactiva cualquier opción que publique puertos de servicios adicionales o cambie los nombres de volúmenes.
5. Pulsa **Deploy**. Comprueba en los logs el éxito de `migrate` y el arranque de `app` y `proxy`. Nunca ejecutes dos despliegues simultáneos con el mismo nombre de proyecto. Verifica la URL de salud y abre el login.
6. Para publicar un dominio, configura DNS hacia este VPS, agrega el dominio al servicio **proxy**, puerto interno **80**, y habilita HTTPS con el certificado de Dokploy. Antes de aceptar usuarios, cambia `APP_URL` al origen HTTPS exacto sin barra final y `COOKIE_SECURE=true`, despliega otra vez y valida el login desde ese dominio.

Para entrar desde otra máquina mientras el origen es local, abre un túnel SSH con un usuario autorizado y usa el mismo puerto local que figura en APP_URL:

```sh
ssh -N -L 8080:127.0.0.1:8080 USUARIO@HOST_DEL_VPS
```

En el navegador abre http://127.0.0.1:8080/login. Usa http://127.0.0.1:8080/portal-cliente para entrar con el código de cotización y el documento del cliente. Para una cuenta administrativa nueva usa el CLI del README y el nombre de proyecto de Dokploy.

## Servicios y datos

- `postgres` usa el volumen `db`. El servicio `migrate` ejecuta los SQL ordenados por versión dentro de transacciones, comprueba su SHA-256 y serializa migraciones concurrentes con un bloqueo.
- `redis` persiste en `cache`; las sesiones expiran a las ocho horas. El reporte agregado se conserva 15 segundos.
- `storage` mantiene datos y metadatos en `files`. La aplicación autoriza cada lectura y escritura. Los identificadores opacos de los archivos apuntan a una cotización o ruta. El límite de archivo es 5 MiB.
- Los servicios internos comparten la red privada del proyecto. Habilitar acceso público solo requiere el proxy. Conserva los tres volúmenes y sus secretos. Un respaldo recuperable debe cubrir la base, los objetos, el metadato del filer y la configuración. La ejecución en un solo VPS no proporciona redundancia.
- Para crear una nueva migración añade otro archivo como `migrations/002_cambio.sql`. Conserva los SQL ya aplicados.
- Los gastos de ruta escriben movimiento, evento y saldos en una transacción. Las rutas con gastos o evidencias conservan sus referencias. La guía pública muestra el estado y el avance; el portal autenticado gestiona mensajes y archivos.
- Para activar IA configura `GEMINI_API_KEY` en el servidor y, si lo deseas, `GEMINI_MODEL`. La operación logística funciona sin clave. Las imágenes de marketing usan el recurso local de respaldo por defecto.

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

## Comprobaciones en el VPS

```sh
cd /workspace/transmudanzasjh
docker compose -p transmudanzasjh-transmudanzasjh-zlkk72 ps -a
docker compose -p transmudanzasjh-transmudanzasjh-zlkk72 logs --tail=25 migrate app proxy
curl -fsS http://127.0.0.1:8080/api/health
```

Salud devuelve HTTP 200 cuando PostgreSQL, Redis y el bucket S3 responden. La prueba de carga y descarga compara los bytes del archivo; una respuesta de salud por sí sola no verifica escrituras.
