// Reads files out of a zip archive (stored or deflated) using its central directory.
// Used for the downloaded seeding sources only; nothing here runs in the web app.

import { inflateRawSync } from 'node:zlib';

interface Entry {
	name: string;
	method: number;
	compressed: number;
	local: number;
}

function entries(zip: Buffer): Entry[] {
	const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
	if (eocd < 0) throw new Error('not a zip archive');
	const count = zip.readUInt16LE(eocd + 10);
	let p = zip.readUInt32LE(eocd + 16);
	const list: Entry[] = [];
	for (let i = 0; i < count; i++) {
		if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error('corrupt zip directory');
		const nameLen = zip.readUInt16LE(p + 28);
		list.push({
			method: zip.readUInt16LE(p + 10),
			compressed: zip.readUInt32LE(p + 20),
			local: zip.readUInt32LE(p + 42),
			name: zip.subarray(p + 46, p + 46 + nameLen).toString('utf8')
		});
		p += 46 + nameLen + zip.readUInt16LE(p + 30) + zip.readUInt16LE(p + 32);
	}
	return list;
}

function read(zip: Buffer, e: Entry): Buffer {
	const start = e.local + 30 + zip.readUInt16LE(e.local + 26) + zip.readUInt16LE(e.local + 28);
	const body = zip.subarray(start, start + e.compressed);
	if (e.method === 0) return Buffer.from(body);
	if (e.method === 8) return inflateRawSync(body);
	throw new Error(`unsupported zip compression method ${e.method}`);
}

/** Extracts one named file. */
export function unzipOne(zip: Buffer, name: string): Buffer {
	const e = entries(zip).find((x) => x.name === name);
	if (!e) throw new Error(`${name} not found in archive`);
	return read(zip, e);
}

/** Extracts every file whose name passes `keep`, by name. */
export function unzipAll(zip: Buffer, keep: (name: string) => boolean): Map<string, Buffer> {
	const out = new Map<string, Buffer>();
	for (const e of entries(zip)) if (keep(e.name)) out.set(e.name, read(zip, e));
	return out;
}
