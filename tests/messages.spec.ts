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
