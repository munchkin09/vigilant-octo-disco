# Apps de iOS y Android

Las apps son la web desplegada dentro de [Capacitor](https://capacitorjs.com). Un cambio en la web
llega a los móviles sin publicar otra versión; solo hay que recompilar si cambia algo de `ios/`,
`android/`, `capacitor.config.js` o los plugins.

- **Identificador** en Apple, Google Play y Firebase: `dev.munchkin09.planificador`.
- **Acceso:** Google no admite su login dentro de una vista web. La app abre el navegador del sistema
  y recupera la sesión con un código de un solo uso. Sirve el mismo cliente OAuth de la web.
- **Avisos:** los envía el Worker con Firebase Cloud Messaging. El domingo a las 19 h, a quien no ha
  previsto ningún día de la semana que entra. Cada día a las 21 h, a quien lo tenía previsto y no lo ha
  confirmado. Las horas son de Madrid y están en `src/lib/server/reminders.ts`.

## Secretos

En GitHub, Settings, Secrets and variables, Actions. El repositorio es público: nada de esto va en el código.

### Propios de este proyecto

| Secreto | De dónde sale |
| --- | --- |
| `APP_URL_DEV`, `APP_URL_PRO` | Dirección https de cada Worker, sin barra final |
| `IOS_PROFILE_BASE64` | Perfil **App Store Connect** del App ID `dev.munchkin09.planificador`, creado con Push Notifications activado |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Clave de subida nueva. La última solo hace falta si difiere de la del almacén |
| `GOOGLE_SERVICES_JSON` | Contenido de `google-services.json`, de la app Android en Firebase |
| `GOOGLE_SERVICE_INFO_PLIST` | Contenido de `GoogleService-Info.plist`, de la app iOS en Firebase |
| `FIREBASE_SERVICE_ACCOUNT` | JSON de una cuenta de servicio del proyecto de Firebase. También va como secreto en cada Worker |

### De la cuenta, reutilizables

| Secreto | De dónde sale |
| --- | --- |
| `IOS_CERT_P12_BASE64`, `IOS_CERT_PASSWORD` | Certificado Apple Distribution del equipo, exportado con su clave privada |
| `ASC_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID` | Clave de equipo de la API de App Store Connect, con rol App Manager |
| `PLAY_SERVICE_ACCOUNT` | JSON de la cuenta de servicio de Google Play, con permiso sobre esta app |

La clave de APNs (`.p8`) también se reutiliza, pero no va en GitHub: se sube a Firebase, en Cloud Messaging.

Para pasar un archivo a base64 en macOS: `base64 -i archivo | pbcopy`. Clave de subida nueva:

```sh
keytool -genkeypair -v -keystore subida.jks -alias subida -keyalg RSA -keysize 2048 -validity 10000
```

## Sacar una versión

Actions, «Apps móviles», Run workflow, en `main`. iOS va a TestFlight y Android a la prueba interna de
Google Play. La primera vez, Google Play exige subir el `.aab` a mano: elige `descarga`.

## Compilar en local

Hace falta Node 24, Xcode 27 o Android Studio, y los dos archivos de Firebase en `ios/App/App/` y
`android/app/` (`node scripts/firebase-de-prueba.mjs` crea unos falsos que solo sirven para compilar).

```sh
APP_URL=https://… npx cap sync
npx cap open ios      # o android
```
