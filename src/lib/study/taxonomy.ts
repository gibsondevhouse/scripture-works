export type TrackingStatus = 'unread' | 'reading' | 'studying' | 'revisit' | 'completed';
export type TrackingPriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';

export interface VerseTracking {
	id: string;
	bookAbbrev: string;
	chapter: number;
	verseStart: number;
	verseEnd: number;
	status: TrackingStatus;
	priority: TrackingPriority;
	/** Encrypted tags (Subphase 1.6); open them with `openTags`. */
	tagsEnc?: string | null;
	updatedAt: string;
}

export interface StatusOption {
	value: TrackingStatus;
	label: string;
	key: string;
	tone: 'muted' | 'gold' | 'study' | 'revisit' | 'done';
}

export interface PriorityOption {
	value: TrackingPriority;
	label: string;
	key: string;
	tone: 'error' | 'gold' | 'body' | 'muted';
}

export const STATUS_OPTIONS: readonly StatusOption[] = [
	{ value: 'unread', label: 'Unread', key: '1', tone: 'muted' },
	{ value: 'reading', label: 'Reading', key: '2', tone: 'gold' },
	{ value: 'studying', label: 'Studying', key: '3', tone: 'study' },
	{ value: 'revisit', label: 'Revisit', key: '4', tone: 'revisit' },
	{ value: 'completed', label: 'Completed', key: '5', tone: 'done' }
];

export const PRIORITY_OPTIONS: readonly PriorityOption[] = [
	{ value: 'urgent', label: 'Urgent', key: '1', tone: 'error' },
	{ value: 'high', label: 'High', key: '2', tone: 'gold' },
	{ value: 'medium', label: 'Medium', key: '3', tone: 'body' },
	{ value: 'low', label: 'Low', key: '4', tone: 'muted' },
	{ value: 'none', label: 'No priority', key: '5', tone: 'muted' }
];

export function statusOption(value: TrackingStatus): StatusOption {
	return STATUS_OPTIONS.find((o) => o.value === value) ?? STATUS_OPTIONS[0];
}

export function priorityOption(value: TrackingPriority): PriorityOption {
	return PRIORITY_OPTIONS.find((o) => o.value === value) ?? PRIORITY_OPTIONS[4];
}

export function isTracked(t?: { status: TrackingStatus; priority: TrackingPriority } | null): boolean {
	return Boolean(t && (t.status !== 'unread' || t.priority !== 'none'));
}
