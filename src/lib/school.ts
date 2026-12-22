import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { cleanSearch, type AttendanceCounts } from "./school-utils";

export const PAGE_SIZE = 10;

type Tables = Database["public"]["Tables"];
export type Student = Tables["students"]["Row"];
export type Teacher = Tables["teachers"]["Row"];
export type StudentInput = Tables["students"]["Insert"];
export type TeacherInput = Tables["teachers"]["Insert"];
export type ClassInput = Tables["classes"]["Insert"];
export type StudentWithClass = Student & { classes: { name: string } | null };

export interface ClassOverview {
  id: string;
  name: string;
  level: string;
  homeroom_teacher_id: string | null;
  homeroom_teacher_name: string | null;
  student_count: number;
}

export interface DailySummary extends AttendanceCounts {
  date: string;
}

export interface RecapRow extends AttendanceCounts {
  student_id: string;
  nis: string;
  name: string;
  class_name: string | null;
}

/** Mengambil seluruh baris, halaman demi halaman, sampai tidak ada lagi. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + 999);
    if (error) throw error;
    if (!data || data.length === 0) break;
    out.push(...data);
  }
  return out;
}

export const studentsQuery = (p: { q: string; classId: string; page: number }) =>
  queryOptions({
    queryKey: ["students", "list", p],
    queryFn: async () => {
      let query = supabase.from("students").select("*, classes(name)", { count: "exact" });
      const q = cleanSearch(p.q);
      if (q) query = query.or(`name.ilike.%${q}%,nis.ilike.%${q}%`);
      if (p.classId) query = query.eq("class_id", p.classId);
      const from = (Math.max(1, p.page) - 1) * PAGE_SIZE;
      const { data, error, count } = await query
        .order("name")
        .order("id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: (data ?? []) as StudentWithClass[], total: count ?? 0 };
    },
  });

export const teachersQuery = (p: { q: string; page: number }) =>
  queryOptions({
    queryKey: ["teachers", "list", p],
    queryFn: async () => {
      let query = supabase.from("teachers").select("*", { count: "exact" });
      const q = cleanSearch(p.q);
      if (q) query = query.or(`name.ilike.%${q}%,nip.ilike.%${q}%,subject.ilike.%${q}%`);
      const from = (Math.max(1, p.page) - 1) * PAGE_SIZE;
      const { data, error, count } = await query
        .order("name")
        .order("id")
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: data ?? [], total: count ?? 0 };
    },
  });

export const teacherOptionsQuery = queryOptions({
  queryKey: ["teachers", "options"],
  queryFn: () =>
    fetchAll<{ id: string; name: string }>((from, to) =>
      supabase.from("teachers").select("id, name").order("name").order("id").range(from, to),
    ),
});

export const classOverviewQuery = queryOptions({
  queryKey: ["classes", "overview"],
  queryFn: async (): Promise<ClassOverview[]> => {
    const rows = await fetchAll((from, to) =>
      supabase.from("class_overview").select("*").order("name").order("id").range(from, to),
    );
    return rows.map((r) => ({
      id: r.id ?? "",
      name: r.name ?? "",
      level: r.level ?? "",
      homeroom_teacher_id: r.homeroom_teacher_id,
      homeroom_teacher_name: r.homeroom_teacher_name,
      student_count: r.student_count ?? 0,
    }));
  },
});

export const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: async () => {
    const count = async (table: "students" | "teachers" | "classes", gender?: string) => {
      let q = supabase.from(table).select("id", { count: "exact", head: true });
      if (gender) q = q.eq("gender", gender);
      const { count: n, error } = await q;
      if (error) throw error;
      return n ?? 0;
    };
    const [students, teachers, classes, male, female, daily] = await Promise.all([
      count("students"),
      count("teachers"),
      count("classes"),
      count("students", "L"),
      count("students", "P"),
      supabase
        .rpc("attendance_daily_summary", { p_start: "2000-01-01", p_end: "2999-12-31" })
        .order("date", { ascending: false })
        .limit(7),
    ]);
    if (daily.error) throw daily.error;
    const days: DailySummary[] = (daily.data ?? []).slice().reverse();
    return { students, teachers, classes, male, female, days };
  },
});

export const classStudentsQuery = (classId: string) =>
  queryOptions({
    queryKey: ["students", "byClass", classId],
    queryFn: () =>
      fetchAll<{ id: string; nis: string; name: string }>((from, to) =>
        supabase
          .from("students")
          .select("id, nis, name")
          .eq("class_id", classId)
          .order("name")
          .order("id")
          .range(from, to),
      ),
  });

export const attendanceByDateQuery = (classId: string, date: string) =>
  queryOptions({
    queryKey: ["attendance", "byDate", classId, date],
    queryFn: () =>
      fetchAll<{ student_id: string; status: string }>((from, to) =>
        supabase
          .from("attendance_records")
          .select("student_id, status, students!inner(class_id)")
          .eq("date", date)
          .eq("students.class_id", classId)
          .order("student_id")
          .range(from, to),
      ),
  });

export const recapQuery = (p: { start: string; end: string; classId: string }) =>
  queryOptions({
    queryKey: ["attendance", "recap", p],
    queryFn: () =>
      fetchAll<RecapRow>((from, to) =>
        supabase
          .rpc(
            "attendance_student_recap",
            p.classId
              ? { p_start: p.start, p_end: p.end, p_class_id: p.classId }
              : { p_start: p.start, p_end: p.end },
          )
          .range(from, to),
      ),
  });

export const allStudentsQuery = queryOptions({
  queryKey: ["students", "all"],
  queryFn: () =>
    fetchAll<StudentWithClass>((from, to) =>
      supabase.from("students").select("*, classes(name)").order("name").order("id").range(from, to),
    ),
});

export const allTeachersQuery = queryOptions({
  queryKey: ["teachers", "all"],
  queryFn: () =>
    fetchAll<Teacher>((from, to) =>
      supabase.from("teachers").select("*").order("name").order("id").range(from, to),
    ),
});

export { supabase };
