CREATE TABLE public.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nip text NOT NULL UNIQUE,
  name text NOT NULL,
  subject text NOT NULL DEFAULT '',
  position text NOT NULL DEFAULT '',
  contact text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  level text NOT NULL DEFAULT '',
  homeroom_teacher_id uuid REFERENCES public.teachers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX classes_homeroom_teacher_id_idx ON public.classes (homeroom_teacher_id);

CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nis text NOT NULL UNIQUE,
  name text NOT NULL,
  gender text NOT NULL DEFAULT 'L',
  class_id uuid REFERENCES public.classes(id) ON DELETE SET NULL,
  address text NOT NULL DEFAULT '',
  guardian_contact text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX students_class_id_idx ON public.students (class_id);
CREATE INDEX students_name_idx ON public.students (name, id);

CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  date date NOT NULL,
  status text NOT NULL DEFAULT 'hadir',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, date)
);
CREATE INDEX attendance_records_date_idx ON public.attendance_records (date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers, public.classes, public.students, public.attendance_records TO anon, authenticated;
GRANT ALL ON public.teachers, public.classes, public.students, public.attendance_records TO service_role;

ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Open demo access to teachers" ON public.teachers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Open demo access to classes" ON public.classes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Open demo access to students" ON public.students FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Open demo access to attendance" ON public.attendance_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE VIEW public.class_overview WITH (security_invoker = true) AS
SELECT c.id, c.name, c.level, c.homeroom_teacher_id, t.name AS homeroom_teacher_name,
  (SELECT count(*) FROM public.students s WHERE s.class_id = c.id)::int AS student_count
FROM public.classes c
LEFT JOIN public.teachers t ON t.id = c.homeroom_teacher_id;
GRANT SELECT ON public.class_overview TO anon, authenticated, service_role;

CREATE FUNCTION public.attendance_daily_summary(p_start date, p_end date)
RETURNS TABLE (date date, hadir int, izin int, sakit int, alpa int)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT a.date,
    count(*) FILTER (WHERE a.status = 'hadir')::int,
    count(*) FILTER (WHERE a.status = 'izin')::int,
    count(*) FILTER (WHERE a.status = 'sakit')::int,
    count(*) FILTER (WHERE a.status = 'alpa')::int
  FROM public.attendance_records a
  WHERE a.date BETWEEN p_start AND p_end
  GROUP BY a.date
  ORDER BY a.date;
$$;

CREATE FUNCTION public.attendance_student_recap(p_start date, p_end date, p_class_id uuid DEFAULT NULL)
RETURNS TABLE (student_id uuid, nis text, name text, class_name text, hadir int, izin int, sakit int, alpa int)
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT s.id, s.nis, s.name, c.name,
    count(a.id) FILTER (WHERE a.status = 'hadir')::int,
    count(a.id) FILTER (WHERE a.status = 'izin')::int,
    count(a.id) FILTER (WHERE a.status = 'sakit')::int,
    count(a.id) FILTER (WHERE a.status = 'alpa')::int
  FROM public.students s
  LEFT JOIN public.classes c ON c.id = s.class_id
  LEFT JOIN public.attendance_records a ON a.student_id = s.id AND a.date BETWEEN p_start AND p_end
  WHERE p_class_id IS NULL OR s.class_id = p_class_id
  GROUP BY s.id, s.nis, s.name, c.name
  ORDER BY c.name NULLS LAST, s.name, s.id;
$$;

GRANT EXECUTE ON FUNCTION public.attendance_daily_summary(date, date) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.attendance_student_recap(date, date, uuid) TO anon, authenticated, service_role;

INSERT INTO public.teachers (id, nip, name, subject, position, contact) VALUES
  ('10000000-0000-0000-0000-000000000001', '198003152005011001', 'Drs. Bambang Sutrisno', 'Matematika', 'Kepala Sekolah', '0812-5550-1001'),
  ('10000000-0000-0000-0000-000000000002', '198507222009022002', 'Siti Rahmawati, S.Pd.', 'Bahasa Indonesia', 'Wakil Kepala Sekolah', '0812-5550-1002'),
  ('10000000-0000-0000-0000-000000000003', '198811052011011003', 'Agus Wijaya, S.Pd.', 'Ilmu Pengetahuan Alam', 'Wali Kelas', '0812-5550-1003'),
  ('10000000-0000-0000-0000-000000000004', '199002182014022004', 'Dewi Lestari, S.Pd.', 'Bahasa Inggris', 'Wali Kelas', '0812-5550-1004'),
  ('10000000-0000-0000-0000-000000000005', '198609302010011005', 'Hendra Gunawan, S.Pd.', 'Ilmu Pengetahuan Sosial', 'Wali Kelas', '0812-5550-1005'),
  ('10000000-0000-0000-0000-000000000006', '199106122015022006', 'Rina Marlina, S.Pd.', 'Matematika', 'Wali Kelas', '0812-5550-1006'),
  ('10000000-0000-0000-0000-000000000007', '198704252012011007', 'Yusuf Hidayat, S.Ag.', 'Pendidikan Agama', 'Wali Kelas', '0812-5550-1007'),
  ('10000000-0000-0000-0000-000000000008', '199208082016022008', 'Maya Puspitasari, S.Pd.', 'Seni Budaya', 'Wali Kelas', '0812-5550-1008'),
  ('10000000-0000-0000-0000-000000000009', '199305172018011009', 'Dimas Prasetyo, S.Pd.', 'Pendidikan Jasmani', 'Guru Mata Pelajaran', '0812-5550-1009'),
  ('10000000-0000-0000-0000-000000000010', '199410032019022010', 'Fitri Handayani, S.Kom.', 'Informatika', 'Guru Mata Pelajaran', '0812-5550-1010');

INSERT INTO public.classes (id, name, level, homeroom_teacher_id) VALUES
  ('20000000-0000-0000-0000-000000000001', 'VII A', 'VII', '10000000-0000-0000-0000-000000000003'),
  ('20000000-0000-0000-0000-000000000002', 'VII B', 'VII', '10000000-0000-0000-0000-000000000004'),
  ('20000000-0000-0000-0000-000000000003', 'VIII A', 'VIII', '10000000-0000-0000-0000-000000000005'),
  ('20000000-0000-0000-0000-000000000004', 'VIII B', 'VIII', '10000000-0000-0000-0000-000000000006'),
  ('20000000-0000-0000-0000-000000000005', 'IX A', 'IX', '10000000-0000-0000-0000-000000000007'),
  ('20000000-0000-0000-0000-000000000006', 'IX B', 'IX', '10000000-0000-0000-0000-000000000008');

INSERT INTO public.students (nis, name, gender, class_id, address, guardian_contact) VALUES
  ('2026001', 'Ahmad Fauzi', 'L', '20000000-0000-0000-0000-000000000001', 'Jl. Melati No. 12, Sukamaju', '0813-5550-2001'),
  ('2026002', 'Aisyah Putri', 'P', '20000000-0000-0000-0000-000000000001', 'Jl. Mawar No. 5, Sukamaju', '0813-5550-2002'),
  ('2026003', 'Bima Saputra', 'L', '20000000-0000-0000-0000-000000000001', 'Jl. Kenanga No. 8, Sukamaju', '0813-5550-2003'),
  ('2026004', 'Citra Ayu Lestari', 'P', '20000000-0000-0000-0000-000000000001', 'Jl. Anggrek No. 21, Mekarsari', '0813-5550-2004'),
  ('2026005', 'Dafa Ramadhan', 'L', '20000000-0000-0000-0000-000000000001', 'Jl. Dahlia No. 3, Mekarsari', '0813-5550-2005'),
  ('2026006', 'Eka Nuraini', 'P', '20000000-0000-0000-0000-000000000002', 'Jl. Cempaka No. 17, Mekarsari', '0813-5550-2006'),
  ('2026007', 'Fajar Nugroho', 'L', '20000000-0000-0000-0000-000000000002', 'Jl. Flamboyan No. 9, Sukamaju', '0813-5550-2007'),
  ('2026008', 'Gita Permata', 'P', '20000000-0000-0000-0000-000000000002', 'Jl. Teratai No. 14, Sukamaju', '0813-5550-2008'),
  ('2026009', 'Hafiz Maulana', 'L', '20000000-0000-0000-0000-000000000002', 'Jl. Merpati No. 2, Cibeber', '0813-5550-2009'),
  ('2025001', 'Indah Sari', 'P', '20000000-0000-0000-0000-000000000003', 'Jl. Kutilang No. 11, Cibeber', '0813-5550-2010'),
  ('2025002', 'Joko Susilo', 'L', '20000000-0000-0000-0000-000000000003', 'Jl. Cendrawasih No. 6, Cibeber', '0813-5550-2011'),
  ('2025003', 'Kartika Dewi', 'P', '20000000-0000-0000-0000-000000000003', 'Jl. Garuda No. 19, Sukamaju', '0813-5550-2012'),
  ('2025004', 'Lukman Hakim', 'L', '20000000-0000-0000-0000-000000000003', 'Jl. Rajawali No. 4, Sukamaju', '0813-5550-2013'),
  ('2025005', 'Melati Anggraini', 'P', '20000000-0000-0000-0000-000000000003', 'Jl. Nuri No. 10, Mekarsari', '0813-5550-2014'),
  ('2025006', 'Naufal Rizky', 'L', '20000000-0000-0000-0000-000000000004', 'Jl. Pahlawan No. 25, Mekarsari', '0813-5550-2015'),
  ('2025007', 'Olivia Rahma', 'P', '20000000-0000-0000-0000-000000000004', 'Jl. Merdeka No. 7, Sukamaju', '0813-5550-2016'),
  ('2025008', 'Putra Aditya', 'L', '20000000-0000-0000-0000-000000000004', 'Jl. Sudirman No. 30, Cibeber', '0813-5550-2017'),
  ('2025009', 'Qonita Zahra', 'P', '20000000-0000-0000-0000-000000000004', 'Jl. Diponegoro No. 16, Cibeber', '0813-5550-2018'),
  ('2024001', 'Rafi Pratama', 'L', '20000000-0000-0000-0000-000000000005', 'Jl. Kartini No. 13, Sukamaju', '0813-5550-2019'),
  ('2024002', 'Salsabila Nur', 'P', '20000000-0000-0000-0000-000000000005', 'Jl. Gatot Subroto No. 22, Sukamaju', '0813-5550-2020'),
  ('2024003', 'Taufik Hidayat', 'L', '20000000-0000-0000-0000-000000000005', 'Jl. Ahmad Yani No. 1, Mekarsari', '0813-5550-2021'),
  ('2024004', 'Umi Kalsum', 'P', '20000000-0000-0000-0000-000000000005', 'Jl. Hasanuddin No. 18, Mekarsari', '0813-5550-2022'),
  ('2024005', 'Vino Bastian', 'L', '20000000-0000-0000-0000-000000000006', 'Jl. Imam Bonjol No. 27, Cibeber', '0813-5550-2023'),
  ('2024006', 'Wulan Sari', 'P', '20000000-0000-0000-0000-000000000006', 'Jl. Pattimura No. 15, Cibeber', '0813-5550-2024'),
  ('2024007', 'Yoga Permana', 'L', '20000000-0000-0000-0000-000000000006', 'Jl. Cut Nyak Dien No. 20, Sukamaju', '0813-5550-2025'),
  ('2024008', 'Zahra Amelia', 'P', '20000000-0000-0000-0000-000000000006', 'Jl. Teuku Umar No. 23, Sukamaju', '0813-5550-2026');

INSERT INTO public.attendance_records (student_id, date, status)
SELECT s.id, d::date,
  CASE abs(hashtext(s.nis || d::date::text)) % 20
    WHEN 0 THEN 'izin' WHEN 1 THEN 'sakit' WHEN 2 THEN 'alpa' ELSE 'hadir' END
FROM public.students s
CROSS JOIN generate_series('2026-12-07'::date, '2026-12-22'::date, interval '1 day') d
WHERE extract(isodow FROM d) < 6;