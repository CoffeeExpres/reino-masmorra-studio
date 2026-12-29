import { parseProject } from './project.js';
import type { MapProject } from './types.js';
export interface Save { name: string; date: number; data: string }
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
const KEY = 'reino-masmorra-saves';
export function listSaves(s: Store): Save[] {
  try {
    const raw = s.getItem(KEY);
    if (raw) return JSON.parse(raw);
    const old = s.getItem('reino-masmorra'); // save único das versões anteriores
    return old ? [{ name: 'Save anterior', date: 0, data: old }] : [];
  } catch { return []; }
}
export function writeSave(s: Store, name: string, p: MapProject) {
  s.setItem(KEY, JSON.stringify([{ name, date: Date.now(), data: JSON.stringify(p) }, ...listSaves(s).filter(x => x.name !== name)]));
}
export const deleteSave = (s: Store, name: string) => s.setItem(KEY, JSON.stringify(listSaves(s).filter(x => x.name !== name)));
export function readSave(s: Store, name: string): MapProject {
  const found = listSaves(s).find(x => x.name === name);
  if (!found) throw new Error('Save não encontrado.');
  return parseProject(found.data);
}
