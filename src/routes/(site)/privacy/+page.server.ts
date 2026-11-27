import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return {
		contactEmail: process.env.PRIVACY_CONTACT_EMAIL || 'privacy@scripture.works'
	};
};
