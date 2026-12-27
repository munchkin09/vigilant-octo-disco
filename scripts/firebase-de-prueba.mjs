// Configuración de Firebase inventada, para comprobar en cada PR que las apps compilan sin secretos.
import { writeFileSync } from 'node:fs';

const id = 'dev.munchkin09.planificador';
const key = 'AIza' + '0'.repeat(35);
writeFileSync(
	'android/app/google-services.json',
	JSON.stringify({
		project_info: { project_number: '1', project_id: 'prueba' },
		client: [
			{
				client_info: { mobilesdk_app_id: '1:1:android:1', android_client_info: { package_name: id } },
				api_key: [{ current_key: key }]
			}
		],
		configuration_version: '1'
	})
);
const values = { API_KEY: key, BUNDLE_ID: id, GCM_SENDER_ID: '1', GOOGLE_APP_ID: '1:1:ios:1', PROJECT_ID: 'prueba' };
writeFileSync(
	'ios/App/App/GoogleService-Info.plist',
	`<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
${Object.entries(values)
	.map(([k, v]) => `<key>${k}</key><string>${v}</string>`)
	.join('\n')}
</dict></plist>
`
);
