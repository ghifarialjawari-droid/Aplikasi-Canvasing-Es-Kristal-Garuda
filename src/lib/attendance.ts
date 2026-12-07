// Aturan absensi (murni, tanpa jaringan) + penyimpanan lokal pengaturan jadwal.
// Dipisah dari App.tsx supaya aturan "tepat waktu / terlambat" bisa diuji dan
// dipakai sama persis oleh layar pegawai, saat absen, dan layar pengaturan admin.

export interface ScheduleLike {
  isActive: boolean;
  checkInStart: string;      // "HH:mm" - absen masuk mulai dibuka
  checkInEnd: string;        // "HH:mm" - batas akhir jam masuk
  checkOutStart: string;
  checkOutEnd: string;
  toleranceMinutes: number;  // toleransi setelah jam masuk
}

export function timeToMinutes(t: string): number {
  const [h, m] = String(t || '').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToHHmm(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60), m = t % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
}

export function minutesOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

// Menit terakhir yang MASIH dihitung tepat waktu:
// jam masuk + toleransi, tetapi tidak pernah melewati batas akhir jam masuk.
export function onTimeUntilMinutes(s: Pick<ScheduleLike, 'checkInStart' | 'checkInEnd' | 'toleranceMinutes'>): number {
  return Math.min(timeToMinutes(s.checkInStart) + Math.max(0, s.toleranceMinutes || 0), timeToMinutes(s.checkInEnd));
}

// Status absen masuk. Kalau aturan jadwal nonaktif, semua dianggap tepat waktu.
export function checkInStatus(s: ScheduleLike, minutes: number): 'Tepat Waktu' | 'Terlambat' {
  if (!s.isActive) return 'Tepat Waktu';
  return minutes > onTimeUntilMinutes(s) ? 'Terlambat' : 'Tepat Waktu';
}

export interface ScheduleSummary {
  opensAt: string;
  onTimeUntil: string;
  limitedByEnd: boolean;   // true = batas tepat waktu dipotong oleh "Batas Akhir Jam Masuk"
  checkOutOpens: string;
  checkOutCloses: string;
}

// Ringkasan dalam bahasa manusia untuk layar pengaturan, supaya admin langsung
// tahu jam berapa tepatnya seorang pegawai masih dianggap tepat waktu.
export function scheduleSummary(s: ScheduleLike): ScheduleSummary {
  const viaTolerance = timeToMinutes(s.checkInStart) + Math.max(0, s.toleranceMinutes || 0);
  const end = timeToMinutes(s.checkInEnd);
  return {
    opensAt: s.checkInStart,
    onTimeUntil: minutesToHHmm(Math.min(viaTolerance, end)),
    limitedByEnd: end < viaTolerance,
    checkOutOpens: s.checkOutStart,
    checkOutCloses: s.checkOutEnd,
  };
}

// ---------- Penyimpanan lokal pengaturan jadwal ----------

// Salinan jadwal terakhir yang BERHASIL dibaca dari server (dipakai semua akun,
// supaya HP tidak jatuh ke jadwal bawaan saat sinyal lemah).
export const KNOWN_SETTINGS_KEY = 'esgaruda_settings_known_v1';
// Perubahan jadwal dari Admin yang belum terbukti tersimpan di server.
export const PENDING_SETTINGS_KEY = 'esgaruda_settings_pending_v1';

export function loadStored<T = any>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

export function storeJson(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* penyimpanan HP penuh */ }
}

export function removeStored(key: string): void {
  try { localStorage.removeItem(key); } catch { /* abaikan */ }
}

// ID absensi unik: waktu + angka acak, supaya dua pegawai yang absen pada milidetik yang sama
// tidak menimpa catatan satu sama lain (server memperbarui baris dengan id yang sama).
export function newAttendanceId(now: number = Date.now(), rand: () => number = Math.random): string {
  return `${now}${rand().toString(36).slice(2, 6)}`;
}
