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
