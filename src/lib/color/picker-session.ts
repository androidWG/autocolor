import {
	formatPickerColor,
	hexToHsv,
	hslToHex,
	hsvToHex,
	normaliseHex,
	type Hsv,
	type PickerColorFormat
} from './color';
import {
	clampPickerChannel,
	displayPickerChannels,
	hexToPickerChannels,
	pickerChannels,
	pickerChannelsToHex,
	type PickerChannelId,
	type PickerChannelValues
} from './picker';
import { clamp } from '../generate/stats';

export interface PickerSessionValues {
	format: PickerColorFormat;
	/** Full-precision working values for the active format. */
	channels: PickerChannelValues;
	/** Integer values displayed in the picker fields and copy string. */
	display: PickerChannelValues;
}

export type PickerSessionEvent =
	| { type: 'channel'; id: PickerChannelId; value: number }
	| { type: 'pad'; s: number; v: number }
	| { type: 'format'; format: PickerColorFormat }
	| { type: 'hex'; hex: string };

export interface PickerSession {
	/** Current emitted colour as bare lowercase sRGB hex. */
	readonly hex: string;
	readonly format: PickerColorFormat;
	/** Working HSV for the pad/handle, including retained hue at achromatic extremes. */
	readonly hsv: Hsv;
	readonly values: PickerSessionValues;
	/** Increments only for genuinely external colour changes. */
	readonly externalRevision: number;
	/** Own emitted colours awaiting parent echoes. */
	readonly pendingEmits: readonly string[];
	readonly drafts: Partial<Record<PickerColorFormat, PickerChannelValues>>;
	transition(event: PickerSessionEvent): PickerSession;
	sync(incomingHex: string): PickerSession;
}

interface SessionState {
	hex: string;
	format: PickerColorFormat;
	hsv: Hsv;
	drafts: Partial<Record<PickerColorFormat, PickerChannelValues>>;
	pendingEmits: readonly string[];
	externalRevision: number;
}

const MAX_PENDING_EMITS = 128;

function clean(value: number): number {
	return value === 0 ? 0 : value;
}

function seedHsv(hex: string): Hsv {
	const { h, s, v } = hexToHsv(hex);
	return { h: clean(h), s: clean(s), v: clean(v) };
}

function pruneCompatibleDrafts(
	drafts: Partial<Record<PickerColorFormat, PickerChannelValues>>,
	hex: string
): Partial<Record<PickerColorFormat, PickerChannelValues>> {
	const compatible: Partial<Record<PickerColorFormat, PickerChannelValues>> = {};
	for (const [key, draft] of Object.entries(drafts)) {
		if (!draft) continue;
		const format = key as PickerColorFormat;
		if (format === 'hex') continue;
		if (pickerChannelsToHex(format, draft) === hex) compatible[format] = { ...draft };
	}
	return compatible;
}

function seedDraftForSwitch(format: PickerColorFormat, hex: string, hsv: Hsv): PickerChannelValues {
	const draft = hexToPickerChannels(hex, format);
	if (format === 'hsb') {
		const s = draft.s ?? 0;
		const v = draft.v ?? 0;
		if (s === 0 || v === 0) draft.h = clean(hsv.h);
	} else if (format === 'hsl') {
		const s = draft.s ?? 0;
		const l = draft.l ?? 0;
		if (s === 0 || l <= 0 || l >= 100) draft.h = clean(hsv.h);
	}
	return draft;
}

function buildSession(state: SessionState): PickerSession {
	const channels = state.drafts[state.format] ?? hexToPickerChannels(state.hex, state.format);
	const display = displayPickerChannels(state.format, channels);
	const session: PickerSession = {
		hex: state.hex,
		format: state.format,
		hsv: { ...state.hsv },
		values: {
			format: state.format,
			channels: { ...channels },
			display
		},
		externalRevision: state.externalRevision,
		pendingEmits: [...state.pendingEmits],
		drafts: { ...state.drafts },
		transition(event) {
			return applyTransition(session, event);
		},
		sync(incoming) {
			return applySync(session, incoming);
		}
	};
	return session;
}

function createFreshSession(
	hex: string,
	format: PickerColorFormat,
	externalRevision: number
): PickerSession {
	return buildSession({
		hex,
		format,
		hsv: seedHsv(hex),
		drafts: { [format]: hexToPickerChannels(hex, format) },
		pendingEmits: [],
		externalRevision
	});
}

export function createPickerSession(hex: string, format: PickerColorFormat = 'hex'): PickerSession {
	return createFreshSession(normaliseHex(hex), format, 0);
}

function stateOf(session: PickerSession): SessionState {
	return {
		hex: session.hex,
		format: session.format,
		hsv: { ...session.hsv },
		drafts: { ...session.drafts },
		pendingEmits: session.pendingEmits,
		externalRevision: session.externalRevision
	};
}

function appendPending(session: PickerSession, nextHex: string): readonly string[] {
	if (nextHex === session.hex) return session.pendingEmits;
	const next = [...session.pendingEmits, nextHex];
	return next.length > MAX_PENDING_EMITS ? next.slice(next.length - MAX_PENDING_EMITS) : next;
}

function deriveHsv(session: PickerSession, nextHex: string, draft: PickerChannelValues): Hsv {
	const seeded = seedHsv(nextHex);
	if (session.format === 'hsb') {
		return {
			h: clean(draft.h ?? seeded.h),
			s: clean(draft.s ?? seeded.s),
			v: clean(draft.v ?? seeded.v)
		};
	}
	if (session.format === 'hsl') {
		const h = clean(draft.h ?? seeded.h);
		const s = clean(draft.s ?? seeded.s);
		const l = clean(draft.l ?? 0);
		if (l <= 0) return { h, s: 0, v: 0 };
		if (l >= 100) return { h, s: 0, v: 100 };
		const converted = seedHsv(hslToHex({ h, s, l }));
		return { h: s <= 0 ? h : converted.h, s: converted.s, v: converted.v };
	}
	const h = seeded.s === 0 || seeded.v === 0 ? session.hsv.h : seeded.h;
	return { h: clean(h), s: clean(seeded.s), v: clean(seeded.v) };
}

function transitionChannel(
	session: PickerSession,
	id: PickerChannelId,
	value: number
): PickerSession {
	const spec = pickerChannels(session.format).find((item) => item.id === id);
	if (!spec || typeof value !== 'number' || !Number.isFinite(value)) return session;
	const previous =
		session.drafts[session.format] ?? hexToPickerChannels(session.hex, session.format);
	const clamped = clampPickerChannel(spec, value);
	if (previous[id] === clamped) return session;
	const active = { ...previous, [id]: clamped };
	const nextHex = pickerChannelsToHex(session.format, active);
	const drafts = pruneCompatibleDrafts({ ...session.drafts, [session.format]: active }, nextHex);
	return buildSession({
		hex: nextHex,
		format: session.format,
		hsv: deriveHsv(session, nextHex, active),
		drafts,
		pendingEmits: appendPending(session, nextHex),
		externalRevision: session.externalRevision
	});
}

function retainPowerlessForPad(
	format: PickerColorFormat,
	fresh: PickerChannelValues,
	previous: PickerChannelValues,
	hsv: Hsv
): PickerChannelValues {
	const next = { ...fresh };
	if (format === 'hsl') {
		const s = fresh.s ?? 0;
		const l = fresh.l ?? 0;
		if (s === 0 || l <= 0 || l >= 100) next.h = clean(previous.h ?? hsv.h);
		if (l <= 0 || l >= 100) next.s = clean(previous.s ?? fresh.s ?? 0);
	} else if (format === 'cmyk') {
		const k = fresh.k ?? 0;
		if (hsv.v <= 0 || k >= 100) {
			next.c = clean(previous.c ?? fresh.c ?? 0);
			next.m = clean(previous.m ?? fresh.m ?? 0);
			next.y = clean(previous.y ?? fresh.y ?? 0);
			next.k = clean(fresh.k ?? 100);
		}
	}
	return next;
}

function transitionPad(session: PickerSession, sRaw: number, vRaw: number): PickerSession {
	if (
		typeof sRaw !== 'number' ||
		!Number.isFinite(sRaw) ||
		typeof vRaw !== 'number' ||
		!Number.isFinite(vRaw)
	) {
		return session;
	}
	const s = clean(clamp(sRaw, 0, 100));
	const v = clean(clamp(vRaw, 0, 100));
	const h = clean(session.hsv.h);
	const hsv = { h, s, v };
	const nextHex = hsvToHex(hsv);
	const drafts = pruneCompatibleDrafts(session.drafts, nextHex);
	if (session.format !== 'hex') {
		if (session.format === 'hsb') {
			drafts.hsb = { ...(session.drafts.hsb ?? {}), h, s, v };
		} else {
			const previous =
				session.drafts[session.format] ?? hexToPickerChannels(session.hex, session.format);
			const fresh = hexToPickerChannels(nextHex, session.format);
			drafts[session.format] = retainPowerlessForPad(session.format, fresh, previous, hsv);
		}
	}
	return buildSession({
		hex: nextHex,
		format: session.format,
		hsv,
		drafts,
		pendingEmits: appendPending(session, nextHex),
		externalRevision: session.externalRevision
	});
}

function transitionHex(session: PickerSession, rawHex: string): PickerSession {
	const nextHex = normaliseHex(rawHex);
	if (nextHex === session.hex) return session;
	return buildSession({
		hex: nextHex,
		format: session.format,
		hsv: seedHsv(nextHex),
		drafts: { [session.format]: hexToPickerChannels(nextHex, session.format) },
		pendingEmits: appendPending(session, nextHex),
		externalRevision: session.externalRevision
	});
}

function transitionFormat(session: PickerSession, format: PickerColorFormat): PickerSession {
	if (format === session.format) return session;
	const drafts = pruneCompatibleDrafts(session.drafts, session.hex);
	if (!drafts[format]) {
		drafts[format] = format === 'hex' ? {} : seedDraftForSwitch(format, session.hex, session.hsv);
	}
	const state = stateOf(session);
	state.format = format;
	state.drafts = drafts;
	return buildSession(state);
}

function applyTransition(session: PickerSession, event: PickerSessionEvent): PickerSession {
	switch (event.type) {
		case 'channel':
			return transitionChannel(session, event.id, event.value);
		case 'pad':
			return transitionPad(session, event.s, event.v);
		case 'format':
			return transitionFormat(session, event.format);
		case 'hex':
			return transitionHex(session, event.hex);
	}
}

function applySync(session: PickerSession, incomingRaw: string): PickerSession {
	const incoming = normaliseHex(incomingRaw);
	if (incoming === session.hex) {
		const last = session.pendingEmits.lastIndexOf(incoming);
		if (last === -1) return session;
		const state = stateOf(session);
		state.pendingEmits = session.pendingEmits.slice(last + 1);
		return buildSession(state);
	}
	const echoIndex = session.pendingEmits.indexOf(incoming);
	if (echoIndex !== -1) {
		const state = stateOf(session);
		state.pendingEmits = session.pendingEmits.slice(echoIndex + 1);
		return buildSession(state);
	}
	return createFreshSession(incoming, session.format, session.externalRevision + 1);
}

function displayedInteger(value: number | undefined): number {
	return clean(Math.round(value ?? 0));
}

/** Copy string for the active picker format using visible integer values. */
export function formatPickerSessionColor(session: PickerSession): string {
	const display = session.values.display;
	switch (session.format) {
		case 'hex':
			return `#${session.hex.toUpperCase()}`;
		case 'hsb':
			return `HSB(${displayedInteger(display.h)}, ${displayedInteger(display.s)}%, ${displayedInteger(display.v)}%)`;
		case 'hsl':
			return `HSL(${displayedInteger(display.h)}, ${displayedInteger(display.s)}%, ${displayedInteger(display.l)}%)`;
		case 'rgb':
			return formatPickerColor(session.hex, 'rgb');
		case 'cmyk':
			return `CMYK(${displayedInteger(display.c)}%, ${displayedInteger(display.m)}%, ${displayedInteger(display.y)}%, ${displayedInteger(display.k)}%)`;
		case 'lab':
			return `LAB(${displayedInteger(display.labL)}, ${displayedInteger(display.labA)}, ${displayedInteger(display.labB)})`;
	}
}
