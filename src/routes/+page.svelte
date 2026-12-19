<script lang="ts">
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { DEFAULT_PALETTE } from '#lib/auto/defaults';
	import { formatHex, mixHex, normaliseHex, randomHex } from '#lib/color';
	import { generate } from '#lib/generator';
	import type { Method } from '#lib/generator';
	import { methodLabel } from '#lib/methods';
	import { navigationModeFor } from '#lib/navigation';
	import {
		DEFAULT_TWEAK_DRAFT,
		loadPersistedState,
		MAX_SLOTS,
		MIN_SLOTS,
		savePersistedState,
		type ColorblindType,
		type PersistedState,
		type SwatchView,
		type TweakDraft
	} from '#lib/state';
	import { setThemePreference } from '#lib/theme';
	import type { ThemePreference } from '#lib/theme';
	import Navigation from '#lib/components/Navigation.svelte';
	import Bottombar from '#lib/components/Bottombar.svelte';
	import Swatch from '#lib/components/Swatch.svelte';

	const DEFAULT_SLOTS = 5;

	const initialColours = Array.from(
		{ length: DEFAULT_SLOTS },
		(_, index) => DEFAULT_PALETTE[index] ?? randomHex()
	);

	let colours = $state<string[]>(initialColours);
	let locked = $state<boolean[]>(initialColours.map(() => false));
	let method = $state<Method>('AUTO');
	let themePreference = $state<ThemePreference>('system');
	let activeView = $state<SwatchView>('default');
	let colorblindType = $state<ColorblindType>('protanopia');
	let tweakActive = $state(false);
	let tweakDraft = $state<TweakDraft>({ ...DEFAULT_TWEAK_DRAFT });
	let dragging = $state(false);
	let version = $state(0);
	let status = $state('');
	let error = $state(false);
	let ready = $state(false);
	let statusTimer: ReturnType<typeof setTimeout> | null = null;
	let navigationMode = $derived(navigationModeFor(activeView, tweakActive));

	$effect(() => {
		if (!ready) return;
		const snapshot: PersistedState = {
			version: 2,
			colours: [...colours],
			locked: [...locked],
			method,
			theme: themePreference,
			activeView,
			colorblindType,
			tweakActive,
			tweakDraft: { ...tweakDraft }
		};
		savePersistedState(snapshot, localStorage);
	});

	function restore(): boolean {
		const loaded = loadPersistedState(localStorage);
		if (!loaded.state) return false;
		const saved = loaded.state;
		colours = [...saved.colours];
		locked = [...saved.locked];
		method = saved.method;
		themePreference = saved.theme;
		activeView = saved.activeView;
		colorblindType = saved.colorblindType;
		tweakActive = saved.tweakActive;
		tweakDraft = { ...saved.tweakDraft };
		setThemePreference(saved.theme, document.documentElement);
		return true;
	}

	function showStatus(message: string, isError = false) {
		status = message;
		error = isError;
		if (statusTimer) clearTimeout(statusTimer);
		statusTimer = setTimeout(() => {
			error = false;
		}, 4000);
	}

	function regenerate() {
		const started = performance.now();
		const slots = colours.map((colour, index) => (locked[index] ? colour : null));
		let next: (string | null)[];
		try {
			next = generate(slots, { method, random: Math.random });
		} catch (cause) {
			showStatus(m.status_auto_error({ error: String(cause) }), true);
			return;
		}
		colours = next.map((colour) => colour ?? randomHex());
		const elapsed = Math.round(performance.now() - started);
		showStatus(
			method === 'AUTO'
				? m.status_auto({ ms: elapsed })
				: m.status_method({ method: methodLabel(method), ms: elapsed })
		);
	}

	function setSize(value: number) {
		const count = Math.max(MIN_SLOTS, Math.min(MAX_SLOTS, Math.round(value)));
		const nextColours = colours.slice(0, count);
		const nextLocked = locked.slice(0, count);
		while (nextColours.length < count) {
			nextColours.push(randomHex());
			nextLocked.push(false);
		}
		colours = nextColours;
		locked = nextLocked;
		regenerate();
	}

	function setMethod(value: Method) {
		method = value;
		regenerate();
	}

	function openColorblind() {
		activeView = 'split';
		tweakActive = false;
	}

	function openTweak() {
		tweakActive = true;
	}

	function backToDefault() {
		activeView = 'default';
		tweakActive = false;
	}

	function confirmTweak() {
		tweakActive = false;
	}

	function toggleLock(index: number) {
		locked = locked.map((value, current) => (current === index ? !value : value));
	}

	function lockAll() {
		locked = locked.map(() => true);
	}

	function unlockAll() {
		locked = locked.map(() => false);
	}

	function updateColour(index: number, value: string) {
		colours = colours.map((colour, current) => (current === index ? normaliseHex(value) : colour));
	}

	function addColourAfter(index: number) {
		if (colours.length >= MAX_SLOTS) {
			showStatus(m.status_max_slots({ max: MAX_SLOTS }), true);
			return;
		}
		const left = colours[index];
		const right = colours[index + 1];
		if (!left || !right) return;
		const added = mixHex(left, right, 0.5);
		colours = [...colours.slice(0, index + 1), added, ...colours.slice(index + 1)];
		locked = [...locked.slice(0, index + 1), false, ...locked.slice(index + 1)];
		version += 1;
		showStatus(m.status_added({ hex: formatHex(added) }));
	}

	function removeColour(index: number) {
		if (colours.length <= MIN_SLOTS) {
			showStatus(m.status_min_slots({ min: MIN_SLOTS }), true);
			return;
		}
		const removed = colours[index];
		colours = colours.filter((_, current) => current !== index);
		locked = locked.filter((_, current) => current !== index);
		version += 1;
		if (removed) showStatus(m.status_removed({ hex: formatHex(removed) }));
	}

	function moveColour(from: number, to: number) {
		if (from === to) return;
		if (from < 0 || from >= colours.length || to < 0 || to >= colours.length) return;
		const nextColours = [...colours];
		const nextLocked = [...locked];
		const [movedColour] = nextColours.splice(from, 1);
		const [movedLock] = nextLocked.splice(from, 1);
		nextColours.splice(to, 0, movedColour);
		nextLocked.splice(to, 0, movedLock);
		colours = nextColours;
		locked = nextLocked;
		version += 1;
	}

	function legacyCopy(text: string): boolean {
		try {
			const area = document.createElement('textarea');
			area.value = text;
			area.setAttribute('readonly', '');
			area.style.position = 'fixed';
			area.style.opacity = '0';
			document.body.appendChild(area);
			area.select();
			const copied = document.execCommand('copy');
			area.remove();
			return copied;
		} catch {
			return false;
		}
	}

	async function copyText(text: string) {
		if (navigator.clipboard?.writeText) {
			try {
				await navigator.clipboard.writeText(text);
				showStatus(m.status_copied({ hex: text }));
				return;
			} catch {
				if (legacyCopy(text)) {
					showStatus(m.status_copied({ hex: text }));
				} else {
					showStatus(m.status_copy_failed(), true);
				}
				return;
			}
		}
		if (legacyCopy(text)) showStatus(m.status_copied({ hex: text }));
		else showStatus(m.status_copy_unavailable(), true);
	}

	function exportPalette() {
		const text = colours.map((colour) => formatHex(colour)).join('\n');
		const blob = new Blob([text], { type: 'text/plain' });
		const url = URL.createObjectURL(blob);
		const link = document.createElement('a');
		link.href = url;
		link.download = 'palette.txt';
		document.body.appendChild(link);
		link.click();
		link.remove();
		URL.revokeObjectURL(url);
		showStatus(m.status_exported({ count: colours.length }));
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target?.closest(
				'input, textarea, select, [contenteditable="true"], [role="menu"], [role="dialog"]'
			)
		) {
			return;
		}
		if (event.code === 'Space' || event.key === ' ') {
			event.preventDefault();
			regenerate();
			return;
		}
		if (/^\d$/.test(event.key)) {
			const index = Number(event.key) - 1;
			if (index >= 0 && index < colours.length) toggleLock(index);
			return;
		}
		const key = event.key.toLowerCase();
		if (key === 'l') lockAll();
		else if (key === 'u') unlockAll();
	}

	onMount(() => {
		const restored = restore();
		ready = true;
		if (!restored) regenerate();
		showStatus(m.status_ready());
		window.addEventListener('keydown', onKeydown);
		return () => {
			window.removeEventListener('keydown', onKeydown);
			if (statusTimer) clearTimeout(statusTimer);
		};
	});
</script>

<div class="flex h-dvh flex-col overflow-hidden bg-bg">
	<Navigation
		mode={navigationMode}
		{method}
		{colorblindType}
		{tweakDraft}
		onMethodChange={setMethod}
		onColorblindTypeChange={(value: ColorblindType) => {
			colorblindType = value;
		}}
		onTweakDraftChange={(draft: TweakDraft) => {
			tweakDraft = draft;
		}}
		onColorblind={openColorblind}
		onTweak={openTweak}
		onBack={backToDefault}
		onTweakConfirm={confirmTweak}
	/>

	<main
		id="palette"
		class="flex min-h-0 flex-1 gap-0.5 bg-bg"
		style="--slots: {colours.length}"
		role="list"
	>
		{#key version}
			{#each colours as hex, index (index)}
				<Swatch
					{hex}
					{index}
					total={colours.length}
					locked={locked[index] ?? false}
					{dragging}
					onRemove={() => removeColour(index)}
					onToggleLock={() => toggleLock(index)}
					onCopyHex={copyText}
					onAdd={() => addColourAfter(index)}
					onMove={moveColour}
					onHexChange={(value: string) => updateColour(index, value)}
					onDragStateChange={(active: boolean) => {
						dragging = active;
					}}
				/>
			{/each}
		{/key}
	</main>

	<Bottombar
		count={colours.length}
		max={MAX_SLOTS}
		{status}
		{error}
		onSize={setSize}
		onLockAll={lockAll}
		onUnlockAll={unlockAll}
		onExport={exportPalette}
	/>
</div>
