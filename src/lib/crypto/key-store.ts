// IndexedDB storage for the device's unlocked, non-extractable CryptoKey (Subphase 1.6).
// Cleared on lock and sign-out. Never touches localStorage (PS-25, PS-28).

const DB_NAME = 'sw-vault';
const STORE_NAME = 'keys';
const ENTRY_KEY = 'active-data-key';

interface StoredEntry {
	userId: string;
	key: CryptoKey;
}

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, 1);
		req.onupgradeneeded = () => {
			if (!req.result.objectStoreNames.contains(STORE_NAME)) {
				req.result.createObjectStore(STORE_NAME);
			}
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

export async function saveDeviceKey(userId: string, key: CryptoKey): Promise<void> {
	if (typeof indexedDB === 'undefined') return;
	const db = await openDb();
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, 'readwrite');
			tx.objectStore(STORE_NAME).put({ userId, key } satisfies StoredEntry, ENTRY_KEY);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}

export async function loadDeviceKey(userId: string): Promise<CryptoKey | null> {
	if (typeof indexedDB === 'undefined') return null;
	const db = await openDb();
	try {
		return await new Promise<CryptoKey | null>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, 'readonly');
			const req = tx.objectStore(STORE_NAME).get(ENTRY_KEY);
			req.onsuccess = () => {
				const entry = req.result as StoredEntry | undefined;
				if (entry && entry.userId === userId && entry.key instanceof CryptoKey) {
					resolve(entry.key);
				} else {
					resolve(null);
				}
			};
			req.onerror = () => reject(req.error);
		});
	} finally {
		db.close();
	}
}

export async function clearDeviceKey(): Promise<void> {
	if (typeof indexedDB === 'undefined') return;
	const db = await openDb();
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE_NAME, 'readwrite');
			tx.objectStore(STORE_NAME).delete(ENTRY_KEY);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}
