// The one email message scripture.works sends: a 6-digit sign-in code (PS-30).
// Plain text and minimal HTML, with no images, no links, and no tracking.

export interface SignInCodeEmail {
	subject: string;
	text: string;
	html: string;
}

export function signInCodeEmail(code: string, expiryMinutes = 10): SignInCodeEmail {
	const safeCode = code.replace(/[^0-9]/g, '');
	const subject = 'Your scripture.works sign-in code';
	const text = [
		`Your scripture.works sign-in code is: ${safeCode}`,
		'',
		`It expires in ${expiryMinutes} minutes and works once.`,
		'If you did not request this code, you can safely ignore this email.'
	].join('\n');

	const html = [
		'<!doctype html>',
		'<html lang="en"><body style="font-family:system-ui,-apple-system,sans-serif;color:#1b1e23;line-height:1.5;margin:24px;">',
		'<p style="margin:0 0 12px;">Your <strong>scripture.works</strong> sign-in code is:</p>',
		`<p style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:600;letter-spacing:0.2em;margin:0 0 16px;">${safeCode}</p>`,
		`<p style="margin:0 0 8px;color:#4b525c;">It expires in ${expiryMinutes} minutes and works once.</p>`,
		'<p style="margin:0;color:#4b525c;font-size:13px;">If you did not request this code, you can safely ignore this email.</p>',
		'</body></html>'
	].join('');

	return { subject, text, html };
}
