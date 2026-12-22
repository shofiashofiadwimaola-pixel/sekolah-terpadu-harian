export type AttendanceStatus = "hadir" | "izin" | "sakit" | "alpa";

export const STATUSES: { value: AttendanceStatus; label: string; short: string }[] = [
  { value: "hadir", label: "Hadir", short: "H" },
  { value: "izin", label: "Izin", short: "I" },
  { value: "sakit", label: "Sakit", short: "S" },
  { value: "alpa", label: "Tidak Hadir", short: "A" },
];

export interface AttendanceCounts {
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
}

export function isStatus(value: string): value is AttendanceStatus {
  return STATUSES.some((s) => s.value === value);
}

/** Persentase kehadiran: jumlah hadir dibagi seluruh catatan, dibulatkan. */
export function attendancePercent(c: AttendanceCounts): number {
  const total = c.hadir + c.izin + c.sakit + c.alpa;
  if (total === 0) return 0;
  return Math.round((c.hadir / total) * 100);
}

/** Membersihkan kata kunci agar aman dipakai di filter pencarian. */
export function cleanSearch(q: string): string {
  return q
    .replace(/[,()%*\\"]/g, " ")
    .trim()
    .slice(0, 60);
}

export function localDateString(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** "2026-12" -> tanggal awal dan akhir bulan. */
export function monthRange(month: string): { start: string; end: string } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const mon = Number(match[2]);
  if (mon < 1 || mon > 12) return null;
  const last = new Date(year, mon, 0).getDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

export function formatTanggal(date: string, opts?: Intl.DateTimeFormatOptions): string {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString("id-ID", opts ?? { day: "numeric", month: "long", year: "numeric" });
}

export function genderLabel(g: string): string {
  return g === "P" ? "Perempuan" : "Laki-laki";
}

/** CSV dengan pemisah titik koma agar langsung rapi saat dibuka di Excel berbahasa Indonesia. */
export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const blob = new Blob(["\uFEFF" + toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, filename);
}

export function errorMessage(e: unknown): string {
  if (typeof e === "object" && e !== null && "code" in e && e.code === "23505") {
    return "Data dengan nomor atau nama tersebut sudah ada.";
  }
  return "Terjadi kesalahan. Silakan coba lagi.";
}
