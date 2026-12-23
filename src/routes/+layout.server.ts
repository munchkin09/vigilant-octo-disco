import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
	me: locals.person && { id: locals.person.id, name: locals.person.name },
	isAdmin: locals.isAdmin
});
