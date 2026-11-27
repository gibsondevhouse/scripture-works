import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const search = url.search || '';
	throw redirect(308, `/login${search}`);
};
