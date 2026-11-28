// Revisa un pinyin escrito a mano contra pinyin-pro, sílaba por sílaba y con tonos. Lo usan las pruebas de las frases
// de Xi Bao y de los nombres en chino de la tienda.
import { pinyin } from 'pinyin-pro';
import { expect } from 'vitest';

const TONES: Record<string, number> = {
  ā: 1, á: 2, ǎ: 3, à: 4, ē: 1, é: 2, ě: 3, è: 4, ī: 1, í: 2, ǐ: 3, ì: 4,
  ō: 1, ó: 2, ǒ: 3, ò: 4, ū: 1, ú: 2, ǔ: 3, ù: 4, ǖ: 1, ǘ: 2, ǚ: 3, ǜ: 4,
};
const tone = (syllable: string) => [...syllable].map((c) => TONES[c] ?? 0).find((t) => t > 0) ?? 0;
const bare = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Compara el pinyin de un texto, sílaba por sílaba y con tonos, con el de pinyin-pro.
 * `neutralOk`: caracteres que ahí van en tono neutro aunque pinyin-pro les ponga tono (意思 yìsi, 朋友 péngyou).
 */
export function checkPinyin({ zh, py }: { zh: string; py: string }, neutralOk: Set<string> = new Set()) {
  const chars = [...zh].filter((c) => /\p{Script=Han}/u.test(c));
  const expected = pinyin(chars.join(''), { toneType: 'symbol', type: 'array' });
  const ours = [...py.normalize('NFC').toLowerCase()].filter((c) => /[a-zü]/.test(c) || c in TONES).join('');
  let i = 0;
  chars.forEach((c, k) => {
    const want = expected[k];
    const got = [...ours].slice(i, i + [...want].length).join('');
    i += [...want].length;
    expect(bare(got), `${zh}: letras de ${c}`).toBe(bare(want));
    const ok = tone(got) === tone(want) || (tone(got) === 0 && neutralOk.has(c));
    expect(ok, `${zh}: tono de ${c} (escrito «${got}», esperado «${want}»)`).toBe(true);
  });
  expect(i, `${zh}: sobran letras en «${py}»`).toBe([...ours].length);
}
