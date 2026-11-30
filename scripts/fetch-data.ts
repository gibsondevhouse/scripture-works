// Downloads the seeding sources into data/ (git-ignored).
//
//   npm run data:fetch
//
// 1. The ten approved corpus files, from one pinned commit, each checked against its SHA-256.
//    Only allowlisted names are ever requested.
// 2. The Berean Standard Bible's structure (paragraphs, poetry, headings) as USFM, from one tagged
//    release of the publisher's repository, checked against its SHA-256. Public domain.
// 3. The OpenBible.info cross-reference dataset (CC BY), unzipped to data/crossrefs/cross_references.txt.
//    OpenBible republishes this file as votes change, so it is not pinned; its checksum is printed
//    and recorded by the echoes seeder.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALLOWED_TRANSLATIONS, CORPUS_SOURCE, STRUCTURE_SOURCE } from '../src/lib/server/corpus-allowlist.ts';
import { CORPUS_DIR, STRUCTURE_DIR, sha256 } from './lib/corpus.ts';
import { unzipOne } from './lib/zip.ts';

const CROSSREF_DIR = 'data/crossrefs';
const CROSSREF_URL = 'https://a.openbible.info/data/cross-references.zip';

async function download(url: string): Promise<Buffer> {
	// Generous enough for the largest corpus file on a slow connection; a stalled download still ends.
	const res = await fetch(url, {
		headers: { 'user-agent': 'scripture-works-seeder' },
		signal: AbortSignal.timeout(300_000)
	});
	if (!res.ok) throw new Error(`${url} answered ${res.status}`);
	return Buffer.from(await res.arrayBuffer());
}

mkdirSync(CORPUS_DIR, { recursive: true });
mkdirSync(CROSSREF_DIR, { recursive: true });
mkdirSync(STRUCTURE_DIR, { recursive: true });

let failed = false;
console.log(`Corpus: ${CORPUS_SOURCE.repository} @ ${CORPUS_SOURCE.commit.slice(0, 7)}`);
for (const t of ALLOWED_TRANSLATIONS) {
	const path = join(CORPUS_DIR, t.file);
	if (existsSync(path) && sha256(readFileSync(path)) === t.sha256) {
		console.log(`  ok        ${t.file}`);
		continue;
	}
	try {
		const body = await download(CORPUS_SOURCE.url(t.file));
		const digest = sha256(body);
		if (digest !== t.sha256) throw new Error(`checksum mismatch (got ${digest.slice(0, 12)}…)`);
		writeFileSync(path, body);
		console.log(`  fetched   ${t.file}`);
	} catch (err) {
		failed = true;
		console.error(`  FAILED    ${t.file}: ${(err as Error).message}`);
	}
}

{
	const s = STRUCTURE_SOURCE;
	const path = join(STRUCTURE_DIR, s.file);
	if (existsSync(path) && sha256(readFileSync(path)) === s.sha256) {
		console.log(`Structure: ${s.repository} ${s.release}\n  ok        ${s.file}`);
	} else {
		try {
			const body = await download(s.url);
			const digest = sha256(body);
			if (digest !== s.sha256) throw new Error(`checksum mismatch (got ${digest.slice(0, 12)}…)`);
			writeFileSync(path, body);
			console.log(`Structure: ${s.repository} ${s.release}\n  fetched   ${s.file}`);
		} catch (err) {
			failed = true;
			console.error(`Structure FAILED: ${s.file}: ${(err as Error).message}`);
		}
	}
}

try {
	const zip = await download(CROSSREF_URL);
	const text = unzipOne(zip, 'cross_references.txt');
	writeFileSync(join(CROSSREF_DIR, 'cross_references.txt'), text);
	console.log(`Cross-references: OpenBible.info (CC BY), sha256 ${sha256(text).slice(0, 12)}…`);
} catch (err) {
	failed = true;
	console.error(`Cross-references FAILED: ${(err as Error).message}`);
}

if (failed) process.exitCode = 1;
