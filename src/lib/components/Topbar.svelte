<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import { m } from '#lib/paraglide/messages.js';
	import { METHODS } from '#lib/generator';
	import type { Method } from '#lib/generator';
	import { methodLabel } from '#lib/methods';

	let {
		method,
		onMethodChange,
		onGenerate
	}: {
		method: Method;
		onMethodChange: (method: Method) => void;
		onGenerate: () => void;
	} = $props();
</script>

<header
	class="relative z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-b border-line bg-panel px-4 py-2.5 max-[720px]:px-3"
>
	<h1 class="m-0 text-[17px] font-medium tracking-[-0.02em] text-muted">
		<span>auto</span><strong class="font-bold text-ink">color</strong>
	</h1>

	<div class="flex min-w-0 flex-wrap items-center gap-2 max-[720px]:flex-[1_1_100%]">
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="group grid min-w-[208px] grid-cols-[1fr_auto] grid-rows-[auto_auto] items-center gap-x-3 rounded-panel border border-line-strong bg-panel px-3 py-1.5 text-left text-ink shadow-sm transition-colors duration-150 ease-out hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[720px]:min-w-0 max-[720px]:flex-[1_1_auto]"
			>
				<span class="col-start-1 row-start-1 text-[10px] tracking-[0.08em] text-muted uppercase">
					{m.method_caption()}
				</span>
				<span class="col-start-1 row-start-2 text-sm leading-tight font-semibold">
					{methodLabel(method)}
				</span>
				<span
					class="col-start-2 row-span-2 size-2 -translate-y-0.5 rotate-45 border-r-[1.5px] border-b-[1.5px] border-muted transition-transform duration-150 ease-out group-data-[state=open]:rotate-[225deg]"
				></span>
			</DropdownMenu.Trigger>

			<DropdownMenu.Portal>
				<DropdownMenu.Content
					align="end"
					sideOffset={6}
					class="z-40 min-w-[248px] rounded-menu border border-line bg-panel p-1.5 shadow-lg"
				>
					<DropdownMenu.RadioGroup
						value={method}
						onValueChange={(value) => onMethodChange(value as Method)}
					>
						{#each METHODS as option (option)}
							<DropdownMenu.RadioItem
								value={option}
								class="flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-ink transition-colors duration-150 ease-out outline-none select-none data-[highlighted]:bg-hover data-[state=checked]:bg-accent-soft data-[state=checked]:font-semibold data-[state=checked]:text-accent"
							>
								{#snippet children({ checked })}
									<span>{methodLabel(option)}</span>
									<span
										class="text-[13px] leading-none text-accent"
										class:opacity-0={!checked}
										aria-hidden="true"
									>
										✓
									</span>
								{/snippet}
							</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>

		<button
			class="inline-flex items-center justify-center gap-2.5 rounded-panel border border-accent bg-accent px-3.5 py-2 font-semibold text-white shadow-sm transition-colors duration-150 ease-out hover:border-[#3d45e8] hover:bg-[#3d45e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			onclick={onGenerate}
		>
			<span>{m.action_generate()}</span>
			<kbd class="rounded bg-white/22 px-1.5 py-0.5 font-sans text-[11px] font-medium">
				{m.shortcut_space()}
			</kbd>
		</button>
	</div>
</header>
