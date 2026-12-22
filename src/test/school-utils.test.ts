import { describe, expect, it } from "vitest";
import { attendancePercent, cleanSearch, monthRange, toCsv } from "@/lib/school-utils";

describe("rekap kehadiran", () => {
  it("menghitung persentase hadir dari seluruh catatan", () => {
    expect(attendancePercent({ hadir: 9, izin: 1, sakit: 1, alpa: 1 })).toBe(75);
    expect(attendancePercent({ hadir: 0, izin: 0, sakit: 0, alpa: 0 })).toBe(0);
  });

  it("menentukan awal dan akhir bulan", () => {
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(monthRange("2028-02")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
    expect(monthRange("abc")).toBeNull();
  });
});

describe("laporan", () => {
  it("mengapit sel yang memuat pemisah atau tanda kutip", () => {
    expect(toCsv(["Nama", "Alamat"], [["Ani", 'Jl. "A"; No. 1']])).toBe(
      'Nama;Alamat\r\nAni;"Jl. ""A""; No. 1"',
    );
  });

  it("membuang karakter filter dari kata kunci pencarian", () => {
    expect(cleanSearch(" ani,(x)% ")).toBe("ani  x");
  });
});
