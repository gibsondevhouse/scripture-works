// Reads files out of a zip archive (stored or deflated) using its central directory.
// Used for the downloaded seeding sources only; nothing here runs in the web app.

import { inflateRawSync } from 'node:zlib';

interface Entry {
	name: string;
	method: number;
	compressed: number;
	local: number;
}

/** Throws unless `length` bytes from `start` lie inside the archive. */
function within(zip: Buffer, start: number, length: number, what: string): void {
	if (start < 0 || length < 0 || start + length > zip.length)
		throw new Error(`corrupt zip: ${what} out of bounds`);
}

function entries(zip: Buffer): Entry[] {
	const eocd = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
	if (eocd < 0) throw new Error('not a zip archive');
	within(zip, eocd, 22, 'end of central directory');
	const count = zip.readUInt16LE(eocd + 10);
	let p = zip.readUInt32LE(eocd + 16);
	const list: Entry[] = [];
	for (let i = 0; i < count; i++) {
		within(zip, p, 46, 'central directory entry');
		if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error('corrupt zip directory');
		const nameLen = zip.readUInt16LE(p + 28);
		within(zip, p + 46, nameLen, 'file name');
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
	within(zip, e.local, 30, `local header of ${e.name}`);
	if (zip.readUInt32LE(e.local) !== 0x04034b50)
		throw new Error(`corrupt zip: bad local header for ${e.name}`);
	const start = e.local + 30 + zip.readUInt16LE(e.local + 26) + zip.readUInt16LE(e.local + 28);
	within(zip, start, e.compressed, `data of ${e.name}`);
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
