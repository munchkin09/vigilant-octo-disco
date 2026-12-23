import type { Person } from '#lib/server/db.ts';

declare global {
	namespace App {
		interface Locals {
			person: Person | null;
			isAdmin: boolean;
		}
	}
}

export {};
