import { expect, it } from 'vitest';
import en from '../messages/en.json';
import fr from '../messages/fr.json';
import pt from '../messages/pt.json';

function parameters(messages: Record<string, string>) {
	return Object.fromEntries(
		Object.entries(messages).map(([key, text]) => [key, (text.match(/\{\w+\}/g) ?? []).sort()])
	);
}

it('keeps message keys and parameters consistent across locales', () => {
	expect(en).toHaveProperty('picker_pad_value');
	expect(en).toHaveProperty('slider_value_input');
	expect(parameters(pt)).toEqual(parameters(en));
	expect(parameters(fr)).toEqual(parameters(en));
});

it('provides colorblind split screen-reader labels in every locale', () => {
	expect(en.colorblind_split_original).toBe('Original');
	expect(en.colorblind_split_simulated).toBe('Simulated: {filter}');
	expect(pt.colorblind_split_original).toBe('Original');
	expect(pt.colorblind_split_simulated).toBe('Simulado: {filter}');
	expect(fr.colorblind_split_original).toBe('Original');
	expect(fr.colorblind_split_simulated).toBe('Simulé : {filter}');
});

it('provides Tweak adjustment, preview and discard messages in every locale', () => {
	expect(en.tweak_adjustment_label).toBe('Palette adjustment');
	expect(pt.tweak_adjustment_label).toBe('Ajuste da paleta');
	expect(fr.tweak_adjustment_label).toBe('Ajustement de la palette');
	expect(en.tweak_preview_original).toBe('Original');
	expect(pt.tweak_preview_original).toBe('Original');
	expect(fr.tweak_preview_original).toBe('Original');
	expect(en.tweak_preview_preview).toBe('Preview');
	expect(pt.tweak_preview_preview).toBe('Pré-visualização');
	expect(fr.tweak_preview_preview).toBe('Aperçu');
	expect(en.tweak_preview_locked).toBe('Preview (locked)');
	expect(pt.tweak_preview_locked).toBe('Pré-visualização (bloqueada)');
	expect(fr.tweak_preview_locked).toBe('Aperçu (verrouillé)');
	expect(en.tweak_discard_title).toBe('Confirm');
	expect(pt.tweak_discard_title).toBe('Confirmar');
	expect(fr.tweak_discard_title).toBe('Confirmer');
	expect(en.tweak_discard_description).toBe(
		'Are you sure you want to discard all tweaks to the palette?'
	);
	expect(pt.tweak_discard_description).toBe(
		'Tem a certeza de que pretende descartar todas as alterações à paleta?'
	);
	expect(fr.tweak_discard_description).toBe(
		'Voulez-vous vraiment abandonner toutes les modifications de la palette ?'
	);
	expect(en.tweak_discard_confirm).toBe('Discard');
	expect(pt.tweak_discard_confirm).toBe('Descartar');
	expect(fr.tweak_discard_confirm).toBe('Abandonner');
	// The component-kit demo keys stay intact for /kit.
	expect(en.kit_dialog_title).toBe('Confirm');
	expect(en.kit_dialog_confirm).toBe('Discard');
});

it('provides shade row and base exit messages in every locale', () => {
	expect(en.shades_row_use).toBe('Use {hex} (ΔL {delta})');
	expect(pt.shades_row_use).toBe('Usar {hex} (ΔL {delta})');
	expect(fr.shades_row_use).toBe('Utiliser {hex} (ΔL {delta})');
	expect(en.shades_base_exit).toBe('Close shades — base {hex}');
	expect(pt.shades_base_exit).toBe('Fechar tons — base {hex}');
	expect(fr.shades_base_exit).toBe('Fermer les nuances — base {hex}');
});

it('provides pure-colour contrast target tooltips in every locale', () => {
	expect(en.contrast_target_black).toBe('Compare with pure black');
	expect(en.contrast_target_white).toBe('Compare with pure white');
	expect(pt.contrast_target_black).toBe('Comparar com preto puro');
	expect(pt.contrast_target_white).toBe('Comparar com branco puro');
	expect(fr.contrast_target_black).toBe('Comparer avec le noir pur');
	expect(fr.contrast_target_white).toBe('Comparer avec le blanc pur');
	expect(en.contrast_target_result).toBe('{target}, {result}');
	expect(pt.contrast_target_result).toBe('{target}, {result}');
	expect(fr.contrast_target_result).toBe('{target}, {result}');
});
