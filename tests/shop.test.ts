// La tienda: accesorios de Xi Bao, nombres en chino de todo lo que se vende, formato del progreso (versión 6) y cómo
// se juntan las compras al sincronizar.
import { describe, expect, it } from 'vitest';
import { buyOutfit, OUTFITS } from '../src/lib/outfits';
import { freshProgress, normalizeProgress, PROGRESS_VERSION, type Progress } from '../src/lib/progress';
import { buyTheme, sealStats, SEALS, THEMES } from '../src/lib/rewards';
import { ACCESSORIES, accessoryById, buyAccessory, itemPrice, selectAccessory } from '../src/lib/shop';
import { mergeProgress } from '../src/lib/sync';
import { checkPinyin } from './pinyinCheck';

const NOW = new Date('2026-11-15T15:00:00Z');
const withCoins = (coins: number): Progress => {
  const p = freshProgress();
  p.rewards.coins = coins;
  return p;
};
const bought = (p: Progress, id: string): Progress => {
  const result = buyAccessory(p, id, NOW);
  if (!result.ok) throw new Error(`No se pudo comprar ${id}: ${result.reason}`);
  return result.p;
};

describe('accesorios de Xi Bao', () => {
  it.each(ACCESSORIES)('compra $name una vez, lo pone y descuenta su precio', (item) => {
    const p = withCoins(item.price + 5);
    p.log = { '2026-11-15': { r: 12, c: 12 } };
    const result = bought(p, item.id);
    expect(result.rewards).toMatchObject({ coins: 5, accessory: item.id, items: [item.id] });
    expect(result.updatedAt).toBe(NOW.getTime());
    // Comprar no cambia la actividad ni las monedas ganadas del día.
    expect(result.log).toEqual(p.log);
    expect(p.rewards.items).toEqual([]);
    expect(buyAccessory(result, item.id, NOW)).toEqual({ ok: false, reason: 'owned' });
  });

  it('rechaza compras desconocidas o sin saldo suficiente, sin tocar el progreso', () => {
    const p = withCoins(29);
    const before = structuredClone(p);
    expect(buyAccessory(p, 'bambu', NOW)).toEqual({ ok: false, reason: 'coins', missing: 1 });
    expect(buyAccessory(p, 'inexistente', NOW)).toEqual({ ok: false, reason: 'unknown' });
    expect(p).toEqual(before);
  });

  it('cambia gratis entre accesorios comprados y deja quitarlo', () => {
    const p = bought(bought(withCoins(500), 'bambu'), 'farol');
    expect(p.rewards.accessory).toBe('farol');
    const changed = selectAccessory(p, 'bambu', NOW);
    expect(changed.rewards).toMatchObject({ accessory: 'bambu', coins: p.rewards.coins });
    expect(selectAccessory(changed, '', NOW).rewards.accessory).toBe('');
    // Uno sin comprar, uno desconocido o el mismo que ya lleva no cambian nada.
    expect(selectAccessory(changed, 'balon', NOW)).toBe(changed);
    expect(selectAccessory(changed, 'inexistente', NOW)).toBe(changed);
    expect(selectAccessory(changed, 'bambu', NOW)).toBe(changed);
  });

  it('los ids no se repiten y los precios son positivos', () => {
    expect(new Set(ACCESSORIES.map((a) => a.id)).size).toBe(ACCESSORIES.length);
    for (const a of ACCESSORIES) expect(a.price, a.id).toBeGreaterThan(0);
    expect(accessoryById('farol')?.name).toBe('Farolillo');
    expect(itemPrice('farol')).toBe(60);
    expect(itemPrice('de-otra-version')).toBe(0);
  });
});

describe('nombres en chino de la tienda', () => {
  /** 功夫 gōngfu, 灯笼 dēnglong, 橘子 júzi: la segunda sílaba va en tono neutro y pinyin-pro le pone tono. */
  const NEUTRAL_OK = new Set(['夫', '笼', '子']);
  const all = [...OUTFITS, ...THEMES, ...ACCESSORIES];

  it('cada cosa tiene nombre en chino, pinyin, nombre y descripción', () => {
    for (const item of all) {
      expect(item.hz.trim(), item.id).not.toBe('');
      expect(item.py.trim(), item.id).not.toBe('');
      expect(item.name.trim(), item.id).not.toBe('');
      expect(item.desc.trim(), item.id).not.toBe('');
    }
  });

  it('el pinyin es correcto, con tonos', () => {
    for (const item of all) checkPinyin({ zh: item.hz, py: item.py }, NEUTRAL_OK);
    expect(() => checkPinyin({ zh: '竹子', py: 'zhùzi' })).toThrow();
  });

  it('los ids y los precios que ya estaban no cambiaron', () => {
    const price = (list: { id: string; price: number }[]) => Object.fromEntries(list.map((x) => [x.id, x.price]));
    expect(price(OUTFITS)).toMatchObject({ clasico: 0, explorador: 120, festival: 180, lluvia: 100, pijama: 80 });
    expect(price(THEMES)).toMatchObject({ laca: 0, jade: 150, tinta: 150, oro: 250, ciruelo: 250 });
    expect(new Set(OUTFITS.map((o) => o.id)).size).toBe(OUTFITS.length);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
  });
});

describe('formato del progreso: versión 6', () => {
  it('el progreso de la versión 5 se conserva y empieza sin accesorios ni récords', () => {
    const current = withCoins(235);
    current.decks = { read: { '1': { due: NOW.toISOString(), stability: 3, difficulty: 5, elapsed_days: 1, scheduled_days: 3, learning_steps: 0, reps: 2, lapses: 0, state: 2 } }, write: {} };
    current.log = { '2026-11-14': { r: 5, w: 2, h: 1, pa: 3, c: 17, t: 240 } };
    current.rewards.themes = ['laca', 'jade'];
    current.rewards.theme = 'jade';
    current.rewards.outfits = ['clasico', 'pijama'];
    current.rewards.outfit = 'pijama';
    current.rewards.seals = { inicio: '2026-11-07' };
    current.updatedAt = 123;
    const { accessory: _accessory, items: _items, ...oldRewards } = current.rewards;
    const { best: _best, ...rest } = current;
    const v5 = JSON.parse(JSON.stringify({ ...rest, v: 5, rewards: oldRewards }));
    expect(v5).not.toHaveProperty('best');
    expect(v5.rewards).not.toHaveProperty('items');
    expect(PROGRESS_VERSION).toBe(6);
    expect(normalizeProgress(v5)).toEqual({ ...current, v: 6 });
  });

  it('normaliza datos incompletos o inválidos sin permitir un accesorio sin comprar', () => {
    const p = normalizeProgress({ rewards: { items: ['bambu', 'bambu', 42, null, '', 'de-otra-version'], accessory: 'farol' }, best: { a: 12.7, b: -3, c: 'x', d: 0 } });
    // Lo que esta versión no conoce se conserva: puede venir de una versión más nueva.
    expect(p.rewards.items).toEqual(['bambu', 'de-otra-version']);
    expect(p.rewards.accessory).toBe('');
    expect(p.best).toEqual({ a: 12 });
    expect(normalizeProgress({ rewards: { items: 'bambu', accessory: 'bambu' }, best: [1, 2] })).toMatchObject({ rewards: { items: [], accessory: '' }, best: {} });
  });

  it('conserva compras, accesorio y récords al exportar y volver a importar', () => {
    const p = { ...bought(bought(withCoins(500), 'tetera'), 'balon'), best: { 'parejas-es': 14 } };
    expect(normalizeProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
});

describe('sincronizar las compras', () => {
  it('une accesorios comprados en cada dispositivo y conserva los dos gastos', () => {
    const base = withCoins(500);
    const local = bought(base, 'bambu');
    const remote = bought(base, 'farol');
    const result = mergeProgress(base, local, remote);
    expect(result.rewards.items).toEqual(['bambu', 'farol']);
    expect(result.rewards.coins).toBe(500 - 30 - 60);
    // Los dos lo cambiaron: gana este dispositivo.
    expect(result.rewards.accessory).toBe('bambu');
    expect(mergeProgress(result, result, result)).toEqual(result);
  });

  it('adopta el accesorio del otro dispositivo si aquí no se cambió, también cuando lo quitó', () => {
    const base = bought(withCoins(500), 'bambu');
    const removed = selectAccessory(base, '', NOW);
    expect(mergeProgress(base, base, removed).rewards.accessory).toBe('');
    expect(mergeProgress(base, removed, base).rewards.accessory).toBe('');
    expect(mergeProgress(base, base, removed).rewards.items).toEqual(['bambu']);
  });

  it.each([60, 500])('cobra una sola vez el mismo accesorio comprado en dos dispositivos (saldo %i)', (coins) => {
    const base = withCoins(coins);
    const result = mergeProgress(base, bought(base, 'farol'), bought(base, 'farol'));
    expect(result.rewards.coins).toBe(coins - 60);
    expect(result.rewards.items).toEqual(['farol']);
    expect(mergeProgress(result, result, result)).toEqual(result);
  });

  it('también cobra una sola vez el mismo tema comprado en dos dispositivos', () => {
    const base = withCoins(400);
    const buy = (p: Progress) => {
      const r = buyTheme(p, 'jade', NOW);
      if (!r.ok) throw new Error(r.reason);
      return r.p;
    };
    const result = mergeProgress(base, buy(base), buy(base));
    expect(result.rewards.coins).toBe(250);
    expect(result.rewards.themes).toEqual(['laca', 'jade']);
  });

  it('suma lo que se pagó dos veces de cada tipo: atuendo, tema y accesorio', () => {
    const base = withCoins(1000);
    const all = (p: Progress) => {
      const a = buyOutfit(p, 'pijama', NOW);
      if (!a.ok) throw new Error(a.reason);
      const b = buyTheme(a.p, 'tinta', NOW);
      if (!b.ok) throw new Error(b.reason);
      return bought(b.p, 'tetera');
    };
    expect(mergeProgress(base, all(base), all(base)).rewards.coins).toBe(1000 - 80 - 150 - 40);
  });

  it('no devuelve monedas por lo que ya estaba comprado en la base', () => {
    const base = bought(withCoins(500), 'bambu');
    const local = bought(base, 'tetera');
    const remote = bought(base, 'balon');
    expect(mergeProgress(base, local, remote).rewards.coins).toBe(500 - 30 - 40 - 50);
  });

  it('sin base une las compras, toma el saldo mayor y el accesorio del progreso más reciente', () => {
    const local = bought(withCoins(500), 'bambu');
    const remote = bought(withCoins(500), 'farol');
    remote.updatedAt = local.updatedAt + 1;
    const result = mergeProgress(undefined, local, remote);
    expect(result.rewards.items).toEqual(['bambu', 'farol']);
    expect(result.rewards.coins).toBe(470);
    expect(result.rewards.accessory).toBe('farol');
  });

  it('nunca deja puesto un accesorio que no quedó comprado', () => {
    const local = { ...freshProgress(), updatedAt: 2 };
    local.rewards = { ...local.rewards, accessory: 'farol', items: [] };
    expect(mergeProgress(undefined, local, freshProgress()).rewards.accessory).toBe('');
  });
});

describe('sellos nuevos', () => {
  const seal = (id: string) => SEALS.find((s) => s.id === id)!;

  it('hay sello para cada nivel completo que ya está en Danzi', () => {
    expect(['hsk1', 'hsk2', 'hsk3', 'hsk4', 'hsk5', 'hsk6'].map((id) => seal(id).goal)).toEqual([300, 200, 500, 1000, 1600, 1800]);
  });

  it('el coleccionista cuenta lo comprado, no lo que viene con la app', () => {
    expect(sealStats(freshProgress()).bought).toBe(0);
    let p = bought(bought(withCoins(2000), 'bambu'), 'farol');
    const outfit = buyOutfit(p, 'pijama', NOW);
    const theme = outfit.ok ? buyTheme(outfit.p, 'jade', NOW) : outfit;
    if (!theme.ok) throw new Error(theme.reason);
    p = theme.p;
    expect(sealStats(p).bought).toBe(4);
    expect(seal('coleccion').value(sealStats(bought(p, 'balon')))).toBe(5);
  });

  it('los del juego salen de las rondas, las parejas y el récord', () => {
    const p: Progress = { ...freshProgress(), log: { '2026-11-14': { g: 2, gp: 21 }, '2026-11-15': { g: 1, gp: 9, r: 4 } }, best: { 'parejas-es': 12, 'parejas-py': 16 } };
    const stats = sealStats(p);
    expect([stats.gameRounds, stats.gamePairs, stats.bestPairs]).toEqual([3, 30, 16]);
    expect(seal('veloz').value(stats)).toBeGreaterThanOrEqual(seal('veloz').goal);
    expect(sealStats(freshProgress()).bestPairs).toBe(0);
  });
});
