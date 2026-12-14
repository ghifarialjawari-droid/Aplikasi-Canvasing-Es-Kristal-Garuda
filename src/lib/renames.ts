// Perubahan ID Login pegawai. Semua kunjungan & absensi tersambung ke pegawai lewat ID
// (kolom pegawaiId), jadi kalau ID diganti, data lama harus ikut dipindah ke ID baru.
// Perpindahan dikirim ke server sebagai satu perintah dan DICATAT di HP sampai server
// mengonfirmasi, sehingga tidak hilang walau sinyal putus.

import { loadStored, storeJson, removeStored } from './attendance';

export interface PendingRename { oldId: string; newId: string; at: number; }

export const PENDING_RENAMES_KEY = 'esgaruda_pending_renames_v1';

export function loadPendingRenames(): PendingRename[] {
  const v = loadStored<PendingRename[]>(PENDING_RENAMES_KEY);
  return Array.isArray(v) ? v.filter(r => r && r.oldId && r.newId) : [];
}

export function savePendingRenames(list: PendingRename[]): void {
  if (list.length === 0) removeStored(PENDING_RENAMES_KEY); else storeJson(PENDING_RENAMES_KEY, list);
}

export function addPendingRename(list: PendingRename[], oldId: string, newId: string, at: number = Date.now()): PendingRename[] {
  if (!oldId || !newId || oldId === newId) return list;
  return [...list, { oldId, newId, at }];
}

// ID akhir setelah semua perubahan yang masih tertunda diterapkan berurutan (A->B lalu B->C = C).
export function mapPegawaiId(id: string, renames: PendingRename[]): string {
  let cur = id;
  for (const r of renames) if (cur === r.oldId) cur = r.newId;
  return cur;
}

// Menerapkan perubahan ID tertunda pada data yang baru dibaca dari server (yang mungkin
// belum sempat dipindah). Mengembalikan daftar yang sama persis kalau tidak ada yang berubah.
export function applyRenames<T extends { pegawaiId: string }>(list: T[], renames: PendingRename[]): T[] {
  if (renames.length === 0) return list;
  let changed = false;
  const out = list.map(item => {
    const next = mapPegawaiId(item.pegawaiId, renames);
    if (next === item.pegawaiId) return item;
    changed = true;
    return { ...item, pegawaiId: next };
  });
  return changed ? out : list;
}

// Kiriman yang masih mengantre di HP (belum terkirim) juga harus memakai ID baru.
export function renameInOutbox<O extends { item?: any }>(ops: O[], oldId: string, newId: string): O[] {
  return ops.map(op => (op.item && op.item.pegawaiId === oldId ? { ...op, item: { ...op.item, pegawaiId: newId } } : op));
}

export interface TargetLike { scope: string; scopeId: string; scopeLabel: string; }

// Target pegawai ikut pindah ke ID baru (dan memakai nama baru) supaya riwayat target tidak yatim.
export function renameInTargets<T extends TargetLike>(targets: T[], oldId: string, newId: string, newLabel: string): T[] {
  return targets.map(t => (t.scope === 'pegawai' && t.scopeId === oldId ? { ...t, scopeId: newId, scopeLabel: newLabel } : t));
}
