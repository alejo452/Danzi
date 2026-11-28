// Atuendos de Xi Bao. Los ids son parte del progreso guardado: nunca se cambian ni se reutilizan.
import type { Progress } from './progress';
import type { BuyResult } from './rewards';

export const DEFAULT_OUTFIT = 'clasico';
export type OutfitId = 'clasico' | 'explorador' | 'festival' | 'lluvia' | 'pijama' | 'cocinero' | 'kungfu' | 'tricolor' | 'dragon';
/** `hz` y `py`: cómo se llama en chino, con su pinyin (tests/shop.test.ts lo revisa). */
export type Outfit = { id: OutfitId; hz: string; py: string; name: string; desc: string; price: number };

// Los precios se mantienen estables: la sincronización los usa para descontar una sola compra
// cuando dos dispositivos compran el mismo atuendo sin conexión. Para cambiar precios hay que
// guardar primero el precio pagado por compra y migrar esa regla de sincronización.
// Los dibujos están en src/components/XiBaoOutfit.tsx.
export const OUTFITS: Outfit[] = [
  { id: 'clasico', hz: '围巾', py: 'wéijīn', name: 'Clásico', desc: 'Su bufanda de siempre, con el color de tu tema.', price: 0 },
  { id: 'pijama', hz: '睡衣', py: 'shuìyī', name: 'Pijama', desc: 'Pijama y gorrito para un repaso antes de dormir.', price: 80 },
  { id: 'lluvia', hz: '雨衣', py: 'yǔyī', name: 'Lluvia', desc: 'Impermeable y gorro para los días lluviosos.', price: 100 },
  { id: 'explorador', hz: '探险家', py: 'tànxiǎnjiā', name: 'Explorador', desc: 'Sombrero y chaleco para descubrir nuevas palabras.', price: 120 },
  { id: 'cocinero', hz: '厨师', py: 'chúshī', name: 'Cocinero', desc: 'Gorro y chaqueta de chef para preparar unos buenos jiaozi.', price: 120 },
  { id: 'kungfu', hz: '功夫', py: 'gōngfu', name: 'Kung-fu', desc: 'Traje y cinta para entrenar con disciplina.', price: 150 },
  { id: 'festival', hz: '节日', py: 'jiérì', name: 'Festival', desc: 'Un traje rojo con detalles dorados para celebrar.', price: 180 },
  { id: 'tricolor', hz: '哥伦比亚', py: 'Gēlúnbǐyà', name: 'Tricolor', desc: 'Sombrero vueltiao y camiseta amarilla: Xi Bao, hincha de Colombia.', price: 200 },
  { id: 'dragon', hz: '龙', py: 'lóng', name: 'Dragón', desc: 'Disfraz de dragón, como en la danza del Año Nuevo chino.', price: 300 },
];

export function isOutfitId(id: unknown): id is OutfitId {
  return OUTFITS.some((outfit) => outfit.id === id);
}

/** Compra el atuendo una sola vez y se lo pone a Xi Bao. No altera las monedas ganadas del día. */
export function buyOutfit(p: Progress, id: string, now: Date): BuyResult {
  const outfit = OUTFITS.find((item) => item.id === id);
  if (!outfit) return { ok: false, reason: 'unknown' };
  const r = p.rewards;
  if (r.outfits.includes(id)) return { ok: false, reason: 'owned' };
  if (r.coins < outfit.price) return { ok: false, reason: 'coins', missing: outfit.price - r.coins };
  return {
    ok: true,
    p: {
      ...p,
      rewards: { ...r, coins: r.coins - outfit.price, outfits: [...r.outfits, id], outfit: id },
      updatedAt: now.getTime(),
    },
  };
}

/** Cambiar entre atuendos comprados, incluido el clásico, siempre es gratis. */
export function selectOutfit(p: Progress, id: string, now: Date): Progress {
  if (!isOutfitId(id) || !p.rewards.outfits.includes(id) || p.rewards.outfit === id) return p;
  return { ...p, rewards: { ...p.rewards, outfit: id }, updatedAt: now.getTime() };
}
