import { APP_USER_AGENT } from '#lib/app-id.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, request }) => ({
	me: locals.person && { id: locals.person.id, name: locals.person.name },
	isAdmin: locals.isAdmin,
	native: !!request.headers.get('user-agent')?.includes(APP_USER_AGENT)
});
