<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { cn } from '#lib/ui/cn';
	import { REDUCED_MOTION_QUERY, prefersReducedMotion, resolveReducedMotion } from '#lib/ui/motion';
	import {
		RollingModel,
		type RollingAlign,
		type RollingFrame,
		type RollingMetrics,
		type RollingModelOptions
	} from '#lib/ui/rolling-number';

	interface Props {
		value: string | number;
		speed?: number;
		duration?: number;
		bounce?: number;
		stagger?: number;
		motionBlur?: boolean;
		blurAmount?: number;
		edgeFade?: number;
		preservesTypedPrefix?: boolean;
		animated?: boolean;
		align?: RollingAlign;
		size?: number;
		lineHeight?: number;
		color?: string;
		fontFamily?: string;
		fontWeight?: number | string;
		scramble?: string;
		locale?: string;
		class?: string;
		onRollingChange?: (moving: boolean) => void;
	}

	let {
		value,
		speed = 1,
		duration = 0.45,
		bounce = 0.1,
		stagger = 0.035,
		motionBlur = true,
		blurAmount = 1,
		edgeFade = 0.18,
		preservesTypedPrefix = false,
		animated = true,
		align = 'start',
		size = undefined,
		lineHeight = 1.25,
		color = undefined,
		fontFamily = undefined,
		fontWeight = undefined,
		scramble = '',
		locale = undefined,
		class: className = '',
		onRollingChange = undefined
	}: Props = $props();

	const TAPS = 4;
	const TAP_NORM = (() => {
		let sum = 0;
		for (let index = -TAPS; index <= TAPS; index += 1) {
			sum += Math.exp(-2.5 * (index / TAPS) ** 2);
		}
		return sum;
	})();

	const model = new RollingModel();
	let widthCache: Record<string, number> = {};

	let ready = $state(false);
	let rollingState = $state<'resting' | 'moving'>('resting');
	let restW = $state(0);
	let canW = $state(0);
	let lineH = $state(0);
	let mode = $derived(scramble.length > 0 ? 'scramble' : 'numeric');

	let root = $state<HTMLSpanElement | null>(null);
	let canvas = $state<HTMLCanvasElement | null>(null);
	let baselineProbe: HTMLSpanElement | null = null;
	let ctx: CanvasRenderingContext2D | null = null;
	let lx: CanvasRenderingContext2D | null = null;
	let layer: HTMLCanvasElement | null = null;
	let dpr = 1;
	let raf = 0;
	let alive = true;
	let reduced = false;

	let fontPx = 16;
	let fontCss = '';
	let ink = '';
	let letterSpacing = '0px';
	let baseline = 8;

	let mediaQuery: MediaQueryList | null = null;
	let reduceObserver: MutationObserver | null = null;
	let themeObserver: MutationObserver | null = null;
	let fontLoadToken = 0;

	const metrics: RollingMetrics = {
		get lineHeight() {
			return lineH;
		},
		advance(glyph: string) {
			let width = widthCache[glyph];
			if (width === undefined) {
				if (!ctx) return 0;
				ctx.font = fontCss;
				setLetterSpacing(ctx, letterSpacing);
				width = ctx.measureText(glyph).width;
				widthCache[glyph] = width;
			}
			return width;
		}
	};

	type LetterSpacedContext = CanvasRenderingContext2D & { letterSpacing?: string };

	function setLetterSpacing(context: CanvasRenderingContext2D, spacing: string) {
		const target = context as LetterSpacedContext;
		if ('letterSpacing' in target) target.letterSpacing = spacing;
	}

	function nowSeconds(): number {
		return performance.now() / 1000;
	}

	function modelOptions(): RollingModelOptions {
		return {
			duration,
			bounce,
			stagger,
			speed,
			motionBlur,
			blurAmount,
			preservesTypedPrefix,
			locale,
			scramble
		};
	}

	function baselineProbeAttachment(node: HTMLElement) {
		const wrapper = document.createElement('span');
		wrapper.className = 'rolling-number-baseline';
		wrapper.setAttribute('aria-hidden', 'true');
		const probe = document.createElement('span');
		probe.className = 'rolling-number-probe';
		probe.setAttribute('aria-hidden', 'true');
		wrapper.append(probe);
		const canvasElement = node.querySelector('canvas');
		if (canvasElement) node.insertBefore(wrapper, canvasElement);
		else node.append(wrapper);
		baselineProbe = probe;
		return () => {
			wrapper.remove();
			baselineProbe = null;
		};
	}

	function measureBaseline(fallback: number): number {
		if (!root || !baselineProbe) return fallback;
		const style = getComputedStyle(root);
		const borderTop = Number.parseFloat(style.borderTopWidth) || 0;
		const paddingTop = Number.parseFloat(style.paddingTop) || 0;
		const rootTop = root.getBoundingClientRect().top;
		const probeBottom = baselineProbe.getBoundingClientRect().bottom;
		// Preserve the fractional CSS baseline so canvas ink matches the DOM line box.
		return probeBottom - rootTop - borderTop + paddingTop;
	}

	function resolveStyle() {
		if (!root) return;
		const style = getComputedStyle(root);
		const nextPx = size ?? (Number.parseFloat(style.fontSize) || 16);
		const nextFont = `${fontWeight ?? style.fontWeight} ${nextPx}px ${fontFamily ?? style.fontFamily}`;
		const nextInk = color ?? style.color;
		const nextLine = Math.round(nextPx * lineHeight);
		const nextSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
		if (nextFont !== fontCss || nextPx !== fontPx || nextSpacing !== letterSpacing) {
			widthCache = {};
		}
		baseline = measureBaseline(nextLine / 2);
		fontPx = nextPx;
		fontCss = nextFont;
		ink = nextInk;
		lineH = nextLine;
		letterSpacing = nextSpacing;
	}

	function ensureCanvas() {
		if (!canvas || !layer) return;
		dpr = Math.min(window.devicePixelRatio || 1, 3);
		const cssWidth = Math.max(1, Math.round(canW));
		const cssHeight = Math.max(1, Math.round(lineH));
		const pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
		const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
		if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
			canvas.width = pixelWidth;
			canvas.height = pixelHeight;
		}
		if (layer.width !== pixelWidth || layer.height !== pixelHeight) {
			layer.width = pixelWidth;
			layer.height = pixelHeight;
		}
	}

	function drawGlyph(ch: string, cx: number, cy: number, alpha: number, radius: number) {
		if (!lx || alpha <= 0.002) return;
		lx.fillStyle = ink;
		if (radius < 0.45) {
			lx.globalAlpha = alpha;
			lx.fillText(ch, cx, cy);
			lx.globalAlpha = 1;
			return;
		}
		lx.globalCompositeOperation = 'lighter';
		for (let index = -TAPS; index <= TAPS; index += 1) {
			const t = index / TAPS;
			lx.globalAlpha = (alpha * Math.exp(-2.5 * t * t)) / TAP_NORM;
			lx.fillText(ch, cx, cy + t * radius);
		}
		lx.globalCompositeOperation = 'source-over';
		lx.globalAlpha = 1;
	}

	function render(frame: RollingFrame) {
		if (!ctx || !lx || !canvas || !layer) return;
		ensureCanvas();
		const width = Math.max(1, canW);
		const height = Math.max(1, lineH);
		lx.setTransform(dpr, 0, 0, dpr, 0, 0);
		lx.clearRect(0, 0, width, height);
		if (root) ink = color ?? getComputedStyle(root).color;
		lx.font = fontCss;
		setLetterSpacing(lx, letterSpacing);
		lx.textAlign = 'center';
		lx.textBaseline = 'alphabetic';
		lx.fillStyle = ink;

		for (const slot of frame.slots) {
			if (slot.opacity <= 0.002) continue;
			const cx = slot.x + slot.width / 2;
			const cy = baseline + slot.rise * height;
			const radius = Math.max(slot.smear, slot.blur);
			const content = slot.content;
			if (content.type === 'reel') {
				const base = Math.floor(content.position);
				for (let face = base - 1; face <= base + 2; face += 1) {
					const y = (face - content.position) * height;
					if (y <= -height || y >= height) continue;
					drawGlyph(model.glyphAt(content.slot, face), cx, cy + y, slot.opacity, radius);
				}
			} else {
				if (content.from) {
					drawGlyph(content.from, cx, cy, slot.opacity * (1 - content.progress), radius);
				}
				if (content.to) {
					drawGlyph(content.to, cx, cy, slot.opacity * content.progress, radius);
				}
			}
		}
		lx.globalAlpha = 1;
		lx.globalCompositeOperation = 'source-over';

		const fade = Math.min(0.49, Math.max(0, edgeFade));
		if (!frame.settled && edgeFade > 0) {
			lx.globalCompositeOperation = 'destination-in';
			const gradient = lx.createLinearGradient(0, 0, 0, height);
			gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
			gradient.addColorStop(fade, 'rgba(0, 0, 0, 1)');
			gradient.addColorStop(1 - fade, 'rgba(0, 0, 0, 1)');
			gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
			lx.fillStyle = gradient;
			lx.fillRect(0, 0, width, height);
			lx.globalCompositeOperation = 'source-over';
		}

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, width, height);
		ctx.drawImage(layer, 0, 0, width, height);
	}

	function setRollingState(next: 'resting' | 'moving') {
		if (rollingState === next) return;
		rollingState = next;
		onRollingChange?.(next === 'moving');
	}

	function startLoop() {
		if (raf || !alive || !ready) return;
		raf = requestAnimationFrame(tick);
	}

	function cancelLoop() {
		if (raf) {
			cancelAnimationFrame(raf);
			raf = 0;
		}
	}

	function finishResting() {
		cancelLoop();
		if (canW !== restW) canW = restW;
		ensureCanvas();
		setRollingState('resting');
	}

	function tick() {
		raf = 0;
		if (!alive || !ready) return;
		const frame = model.frame(nowSeconds(), metrics, canW, align);
		render(frame);
		if (!frame.settled) {
			raf = requestAnimationFrame(tick);
			return;
		}
		finishResting();
	}

	function syncText(text: string, allowAnimation = true) {
		if (!ready || !alive) return;
		resolveStyle();
		const options = modelOptions();
		model.configure(options);
		const previousRest = restW;
		const at = nowSeconds();
		model.sync(text, allowAnimation && animated && !reduced, at);
		restW = model.restWidth(text, metrics);
		canW = model.isMoving ? Math.max(restW, previousRest) : restW;
		ensureCanvas();
		if (model.isMoving) {
			const frame = model.frame(at, metrics, canW, align);
			render(frame);
			if (!frame.settled) {
				setRollingState('moving');
				startLoop();
				return;
			}
		}
		finishResting();
	}

	function snapCurrent() {
		if (!ready || !alive) return;
		const text = String(value);
		resolveStyle();
		model.configure(modelOptions());
		model.sync(text, false, nowSeconds());
		restW = model.restWidth(text, metrics);
		canW = restW;
		ensureCanvas();
		cancelLoop();
		setRollingState('resting');
	}

	function readyGlyphs(): string {
		return (scramble || '0123456789') + String(value);
	}

	async function loadFonts(): Promise<void> {
		if (typeof document === 'undefined') return;
		const fonts = document.fonts;
		if (!fonts || typeof fonts.load !== 'function') return;
		try {
			await fonts.load(fontCss, readyGlyphs());
		} catch {
			// Fall back to the computed font metrics.
		}
	}

	function relayout() {
		if (!ready || !alive) return;
		const previousFont = `${fontPx}|${fontCss}|${lineH}|${letterSpacing}`;
		resolveStyle();
		const nextFont = `${fontPx}|${fontCss}|${lineH}|${letterSpacing}`;
		model.configure(modelOptions());
		model.reset();
		cancelLoop();
		const text = String(value);
		model.sync(text, false, nowSeconds());
		restW = model.restWidth(text, metrics);
		canW = restW;
		ensureCanvas();
		setRollingState('resting');
		if (nextFont !== previousFont) {
			const token = ++fontLoadToken;
			void loadFonts().then(() => {
				if (!alive || !ready || token !== fontLoadToken) return;
				untrack(() => {
					resolveStyle();
					model.configure(modelOptions());
					model.reset();
					const currentText = String(value);
					model.sync(currentText, false, nowSeconds());
					restW = model.restWidth(currentText, metrics);
					canW = restW;
					ensureCanvas();
					setRollingState('resting');
				});
			});
		}
	}

	function applyReducedMotion(next: boolean) {
		const was = reduced;
		reduced = next;
		if (next && !was && (rollingState === 'moving' || model.isMoving)) {
			untrack(() => snapCurrent());
		}
	}

	function syncReducedMotion() {
		const osPrefersReduced =
			typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
		applyReducedMotion(
			resolveReducedMotion(osPrefersReduced, document.documentElement.dataset.reduceMotion)
		);
	}

	function handleThemeMutation() {
		if (!alive || !ready) return;
		const previousFont = `${fontPx}|${fontCss}|${lineH}|${letterSpacing}`;
		resolveStyle();
		const nextFont = `${fontPx}|${fontCss}|${lineH}|${letterSpacing}`;
		if (nextFont !== previousFont) {
			untrack(() => relayout());
			return;
		}
		if (model.isMoving || rollingState === 'moving') {
			const frame = model.frame(nowSeconds(), metrics, canW, align);
			render(frame);
			if (frame.settled) finishResting();
		}
	}

	function observeAncestors() {
		if (!root || typeof MutationObserver === 'undefined') return;
		themeObserver?.disconnect();
		themeObserver = new MutationObserver(handleThemeMutation);
		let node: Element | null = root;
		while (node) {
			themeObserver.observe(node, {
				attributes: true,
				attributeFilter: ['data-theme', 'data-overlay-tone']
			});
			if (node === document.documentElement) break;
			node = node.parentElement;
		}
	}

	onMount(() => {
		alive = true;
		const context = canvas?.getContext('2d');
		if (!context) return;
		ctx = context;
		layer = document.createElement('canvas');
		const layerContext = layer.getContext('2d');
		if (!layerContext) return;
		lx = layerContext;
		reduced = prefersReducedMotion();
		resolveStyle();
		if (typeof window.matchMedia === 'function') {
			mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
			mediaQuery.addEventListener('change', syncReducedMotion);
		}
		reduceObserver = new MutationObserver(syncReducedMotion);
		reduceObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-reduce-motion']
		});
		observeAncestors();
		void (async () => {
			await loadFonts();
			if (!alive) return;
			resolveStyle();
			ready = true;
		})();
		return () => {
			alive = false;
			cancelLoop();
			mediaQuery?.removeEventListener('change', syncReducedMotion);
			mediaQuery = null;
			reduceObserver?.disconnect();
			reduceObserver = null;
			themeObserver?.disconnect();
			themeObserver = null;
		};
	});

	$effect(() => {
		const text = String(value);
		if (!ready) return;
		untrack(() => syncText(text));
	});

	let lookSignature = $derived(
		JSON.stringify([
			size,
			fontFamily,
			fontWeight,
			color,
			lineHeight,
			scramble,
			locale,
			align,
			motionBlur,
			blurAmount,
			edgeFade,
			preservesTypedPrefix,
			duration,
			bounce,
			stagger,
			speed
		])
	);

	$effect(() => {
		const signature = lookSignature;
		void signature;
		if (!ready) return;
		untrack(() => relayout());
	});

	$effect(() => {
		const isAnimated = animated;
		if (isAnimated || !ready) return;
		untrack(() => snapCurrent());
	});
</script>

<span
	bind:this={root}
	class={cn('rolling-number', className)}
	data-rolling-state={rollingState}
	data-rolling-mode={mode}
	{@attach baselineProbeAttachment}
>
	<span class="rolling-number-text">{String(value)}</span><canvas
		bind:this={canvas}
		class="rolling-number-canvas"
		data-align={align}
		aria-hidden="true"
		style:width="{canW}px"
		style:height="{lineH}px"
	></canvas>
</span>

<style>
	.rolling-number {
		position: relative;
		display: inline-block;
		overflow: visible;
	}

	.rolling-number-text {
		display: inline;
	}

	.rolling-number :global(.rolling-number-baseline) {
		position: absolute;
		top: 0;
		left: 0;
		width: 0;
		height: 0;
		visibility: hidden;
		pointer-events: none;
		user-select: none;
	}

	.rolling-number :global(.rolling-number-probe) {
		display: inline-block;
		width: 0;
		height: 0;
		vertical-align: baseline;
	}

	.rolling-number[data-rolling-state='moving'] .rolling-number-text {
		opacity: 0;
	}

	.rolling-number-canvas {
		position: absolute;
		top: 0;
		left: 0;
		display: block;
		visibility: hidden;
		pointer-events: none;
	}

	.rolling-number[data-rolling-state='moving'] .rolling-number-canvas {
		visibility: visible;
	}

	.rolling-number-canvas[data-align='end'] {
		left: auto;
		right: 0;
	}

	.rolling-number-canvas[data-align='center'] {
		left: 50%;
		transform: translateX(-50%);
	}
</style>
