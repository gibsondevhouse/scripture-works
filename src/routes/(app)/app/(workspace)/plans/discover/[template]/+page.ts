import { error } from '@sveltejs/kit';
import { templateById } from '#lib/plans/catalog.js';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
	const template = templateById(params.template);
	if (!template) error(404, 'There is no reading plan by that name.');
	return { templateId: template.id };
};
