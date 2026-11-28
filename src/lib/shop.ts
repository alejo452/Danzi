// Cosas de la tienda que se guardan en `rewards.items`: los accesorios de Xi Bao. Funciones puras.
//
// Los ids son parte del progreso guardado y los precios los usa la sincronización (para cobrar una sola vez lo que se
// compró en dos dispositivos): nunca se cambian ni se reutilizan. Cada cosa lleva su nombre en chino, con pinyin, para
// aprender una palabra más; tests/shop.test.ts revisa ese pinyin.
import type { Progress } from './progress';
import type { BuyResult } from './rewards';

export type Accessory = {
  id: string;
  /** Cómo se llama en chino, con su pinyin. */
  hz: string;
  py: string;
  name: string;
  desc: string;
  price: number;
};

/** Accesorios: Xi Bao los tiene al lado en Inicio y al terminar los ejercicios. Se dibujan en XiBaoAccessory.tsx. */
export const ACCESSORIES: Accessory[] = [
  { id: 'bambu', hz: '竹子', py: 'zhúzi', name: 'Bambú', desc: 'La comida favorita de cualquier panda.', price: 30 },
  { id: 'libros', hz: '书', py: 'shū', name: 'Libros', desc: 'Una pila de libros para seguir aprendiendo.', price: 30 },
  { id: 'tetera', hz: '茶壶', py: 'cháhú', name: 'Tetera', desc: 'Té caliente para acompañar el repaso.', price: 40 },
  { id: 'baozi', hz: '包子', py: 'bāozi', name: 'Baozi', desc: 'Panecillos al vapor, recién hechos.', price: 40 },
  { id: 'balon', hz: '足球', py: 'zúqiú', name: 'Balón', desc: 'Para un picadito después de estudiar.', price: 50 },
  { id: 'farol', hz: '灯笼', py: 'dēnglong', name: 'Farolillo', desc: 'Un farolillo rojo, como los del Año Nuevo chino.', price: 60 },
];

export function accessoryById(id: string): Accessory | undefined {
  return ACCESSORIES.find((a) => a.id === id);
}

/** Precio de una cosa de `rewards.items`, o 0 si esta versión no la conoce. */
export function itemPrice(id: string): number {
  return accessoryById(id)?.price ?? 0;
}

/** Compra un accesorio una sola vez y se lo pone a Xi Bao. No altera las monedas ganadas del día. */
export function buyAccessory(p: Progress, id: string, now: Date): BuyResult {
  const item = accessoryById(id);
  if (!item) return { ok: false, reason: 'unknown' };
  const r = p.rewards;
  if (r.items.includes(id)) return { ok: false, reason: 'owned' };
  if (r.coins < item.price) return { ok: false, reason: 'coins', missing: item.price - r.coins };
  return {
    ok: true,
    p: { ...p, rewards: { ...r, coins: r.coins - item.price, items: [...r.items, id], accessory: id }, updatedAt: now.getTime() },
  };
}

/** Pone un accesorio comprado, o lo quita con ''. Cambiarlo siempre es gratis. */
export function selectAccessory(p: Progress, id: string, now: Date): Progress {
  if (p.rewards.accessory === id) return p;
  if (id !== '' && (!accessoryById(id) || !p.rewards.items.includes(id))) return p;
  return { ...p, rewards: { ...p.rewards, accessory: id }, updatedAt: now.getTime() };
}
