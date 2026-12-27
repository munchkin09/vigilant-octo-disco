# Planificador semanal

Cada persona prevé qué días de la semana hará una actividad, confirma los que ha cumplido y puede
añadir una nota por día. Hay un histórico por semanas y un formulario para que el admin gestione
quién puede entrar.

SvelteKit y TypeScript 7 en Cloudflare Workers, con D1 como base de datos y acceso con Google.

## Trabajar en local

```sh
npm install
cp .env.example .env   # rellena los valores
npm run db:local       # crea la base de datos local
npm run dev            # http://localhost:5173
```

`npm run check` revisa los tipos, `npm test` pasa las pruebas y `npm run preview` ejecuta la
aplicación compilada en el entorno de Workers.

## Desplegar

| Entorno | Worker y base de datos | Cuándo |
| --- | --- | --- |
| DEV | `planificador-dev` | Con cada cambio en `main` |
| PRO | `planificador` | A mano: Actions, «Comprobar y desplegar», entorno `production` |

El despliegue crea la base de datos la primera vez y aplica las migraciones de `migrations/`.
Necesita estos secretos en el repositorio: `CLOUDFLARE_API_TOKEN` (con permiso para editar Workers y
D1), `CLOUDFLARE_ACCOUNT_ID`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `ADMIN_EMAIL`.

Opcional: `FIREBASE_SERVICE_ACCOUNT`, para enviar avisos a las apps.

## Apps de iOS y Android

La misma web, empaquetada con Capacitor y con avisos push. Todo en [docs/movil.md](docs/movil.md).

## Acceso

Solo entran los correos dados de alta en la base de datos. El de `ADMIN_EMAIL` se da de alta solo la
primera vez que entra, y desde «Personas» añade a los demás. Dar de baja a alguien cierra sus
sesiones y conserva su histórico.

El repositorio es público: ningún nombre ni correo real va en el código.
