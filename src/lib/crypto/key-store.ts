// IndexedDB storage for the device's unlocked, non-extractable CryptoKey (Subphase 1.6).
// Cleared on lock and sign-out. Never touches localStorage (PS-25, PS-28).
//
// IndexedDB can be missing or refuse to open (some private-browsing modes, blocked site data).
// Then the key simply lives in memory for this page: loading finds nothing, saving and clearing
// do nothing, and the vault asks for the passphrase on the next visit (CC-001-13).

const DB_NAME = 'sw-vault';
const STORE_NAME = 'keys';
const ENTRY_KEY = 'active-data-key';

interface StoredEntry {
	userId: string;
	key: CryptoKey;
}

function openDb(): Promise<IDBDatabase | null> {
	if (typeof indexedDB === 'undefined') return Promise.resolve(null);
	return new Promise((resolve) => {
		let req: IDBOpenDBRequest;
		try {
			req = indexedDB.open(DB_NAME, 1);
		} catch {
			resolve(null);
			return;
		}
		req.onupgradeneeded = () => {
			if (!req.result.objectStoreNames.contains(STORE_NAME)) {
				req.result.createObjectStore(STORE_NAME);
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => resolve(null);
		req.onblocked = () => resolve(null);
	});
}

/** Runs one request in its own transaction; resolves `fallback` if anything fails or aborts. */
async function withStore<T>(
	mode: IDBTransactionMode,
	run: (store: IDBObjectStore) => IDBRequest,
	result: (req: IDBRequest) => T,
	fallback: T
): Promise<T> {
	const db = await openDb();
	if (!db) return fallback;
	try {
		return await new Promise<T>((resolve) => {
			const tx = db.transaction(STORE_NAME, mode);
			const req = run(tx.objectStore(STORE_NAME));
			tx.oncomplete = () => resolve(result(req));
			tx.onerror = () => resolve(fallback);
			tx.onabort = () => resolve(fallback);
		});
	} catch {
		return fallback;
	} finally {
		db.close();
	}
}

/** Returns whether the key was stored on this device. */
export function saveDeviceKey(userId: string, key: CryptoKey): Promise<boolean> {
	return withStore(
		'readwrite',
		(store) => store.put({ userId, key } satisfies StoredEntry, ENTRY_KEY),
		() => true,
		false
	);
}

export function loadDeviceKey(userId: string): Promise<CryptoKey | null> {
	return withStore(
		'readonly',
		(store) => store.get(ENTRY_KEY),
		(req) => {
			const entry = req.result as StoredEntry | undefined;
			return entry && entry.userId === userId && entry.key instanceof CryptoKey ? entry.key : null;
		},
		null
	);
}

/** Returns whether the device no longer holds a key (true when there is no storage at all). */
export async function clearDeviceKey(): Promise<boolean> {
	if (typeof indexedDB === 'undefined') return true;
	return withStore(
		'readwrite',
		(store) => store.delete(ENTRY_KEY),
		() => true,
		false
	);
}
