# autocolor

A small, client-only palette generator. It builds palettes of two to sixteen colours either from a curated cassette of palettes or from classic colour harmonies, and lets you lock, reorder, edit, copy, and export the result.

## Stack

- SvelteKit 3 with Svelte 5 runes
- TypeScript (strict)
- Tailwind CSS 4
- Paraglide JS for translations
- bits-ui for accessible primitives
- Vitest for tests
- `@sveltejs/adapter-static` for static output

## Getting started

```sh
pnpm install
pnpm dev
```

Open the printed local URL. The app runs entirely in the browser; there is no server-side state.

## Scripts

```sh
pnpm dev       # development server
pnpm build     # production build into build/
pnpm preview   # preview the production build
pnpm check     # Svelte and TypeScript diagnostics
pnpm lint      # Prettier and ESLint checks
pnpm format    # format the repository
pnpm test      # unit tests
```

## Deploying to GitHub Pages

The project builds to a static site. Set `BASE_PATH` to the repository path when the site is served from a project page:

```sh
BASE_PATH=/autocolor pnpm build
```

Leave `BASE_PATH` unset for a user or custom-domain site served from `/`. The included GitHub Actions workflow sets `BASE_PATH` from the repository name automatically.

## Project layout

```text
src/lib/color.ts        colour conversions, CIEDE2000, mixing
src/lib/generator.ts    Auto and harmony palette generation
src/lib/cassette.json   bundled source palettes
src/lib/components/     UI components
src/lib/paraglide/      generated message functions and runtime
src/routes/+page.svelte app state, persistence, shortcuts
tests/                  Vitest specs (run by pnpm test)
scripts/                offline prior trainer and evaluation
messages/               translation files (en, pt, fr)
```

## Keyboard shortcuts

- `Space` — generate a new palette
- `1`–`9` — toggle the lock on that swatch
- `L` — lock every swatch
- `U` — unlock every swatch
- `Escape` — close the open menu, editor, or tooltip
