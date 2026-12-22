import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ConfirmDelete,
  DataPagination,
  EmptyRow,
  PageHeader,
  Panel,
  RouteError,
  RouteNotFound,
  SearchInput,
} from "@/components/shared";
import {
  classOverviewQuery,
  PAGE_SIZE,
  studentsQuery,
  supabase,
  type ClassOverview,
  type StudentWithClass,
} from "@/lib/school";
import { errorMessage, genderLabel } from "@/lib/school-utils";
import { pageHead } from "@/lib/head";

const searchSchema = z.object({
  q: z.string().optional(),
  kelas: z.string().optional(),
  hal: z.number().default(1).catch(1),
});

export const Route = createFileRoute("/_authenticated/peserta-didik")({
  validateSearch: searchSchema,
  head: () => pageHead("Data Peserta Didik", "Kelola data peserta didik: tambah, ubah, hapus, cari."),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", classId: search.kelas ?? "", page: search.hal }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(studentsQuery(deps)),
      context.queryClient.ensureQueryData(classOverviewQuery),
    ]);
  },
  component: StudentsPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function StudentsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const page = Math.max(1, search.hal);
  const { data } = useSuspenseQuery(
    studentsQuery({ q: search.q ?? "", classId: search.kelas ?? "", page }),
  );
  const { data: classes } = useSuspenseQuery(classOverviewQuery);
  const [form, setForm] = useState<{ student: StudentWithClass | null } | null>(null);
  const [toDelete, setToDelete] = useState<StudentWithClass | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["students"] }),
      queryClient.invalidateQueries({ queryKey: ["classes"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["attendance"] }),
    ]);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("students").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Data peserta didik dihapus.");
      const wasLastOnPage = data.rows.length === 1 && page > 1;
      setToDelete(null);
      await refresh();
      if (wasLastOnPage) void navigate({ to: ".", search: (prev) => ({ ...prev, hal: page - 1 }) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <PageHeader
        title="Data Peserta Didik"
        description="Daftar seluruh peserta didik beserta kelas dan kontak wali."
        actions={
          <Button onClick={() => setForm({ student: null })}>
            <Plus className="size-4" /> Tambah Peserta Didik
          </Button>
        }
      />

      <Panel>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <SearchInput
            value={search.q ?? ""}
            placeholder="Cari nama atau NIS…"
            onCommit={(q) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, q: q || undefined, hal: 1 }),
                replace: true,
              })
            }
          />
          <Select
            value={search.kelas ?? "semua"}
            onValueChange={(v) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, kelas: v === "semua" ? undefined : v, hal: 1 }),
              })
            }
          >
            <SelectTrigger className="w-full sm:w-44" aria-label="Filter kelas">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="semua">Semua kelas</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">No</TableHead>
              <TableHead>NIS</TableHead>
              <TableHead>Nama</TableHead>
              <TableHead>Jenis Kelamin</TableHead>
              <TableHead>Kelas</TableHead>
              <TableHead>Alamat</TableHead>
              <TableHead>Kontak Wali</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.length === 0 ? (
              <EmptyRow colSpan={8} text="Tidak ada peserta didik yang cocok." />
            ) : (
              data.rows.map((s, i) => (
                <TableRow key={s.id}>
                  <TableCell className="tabular-nums">{(page - 1) * PAGE_SIZE + i + 1}</TableCell>
                  <TableCell className="tabular-nums">{s.nis}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">{s.name}</TableCell>
                  <TableCell className="whitespace-nowrap">{genderLabel(s.gender)}</TableCell>
                  <TableCell className="whitespace-nowrap">{s.classes?.name ?? "–"}</TableCell>
                  <TableCell className="min-w-48">{s.address || "–"}</TableCell>
                  <TableCell className="whitespace-nowrap">{s.guardian_contact || "–"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${s.name}`}
                        onClick={() => setForm({ student: s })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={`Hapus ${s.name}`}
                        onClick={() => setToDelete(s)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <DataPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={data.total}
          onPage={(p) => void navigate({ to: ".", search: (prev) => ({ ...prev, hal: p }) })}
        />
      </Panel>

      {form ? (
        <StudentDialog
          key={form.student?.id ?? "baru"}
          student={form.student}
          classes={classes}
          onClose={() => setForm(null)}
          onSaved={refresh}
        />
      ) : null}
      <ConfirmDelete
        open={toDelete !== null}
        name={toDelete?.name ?? ""}
        pending={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  );
}

function StudentDialog({
  student,
  classes,
  onClose,
  onSaved,
}: {
  student: StudentWithClass | null;
  classes: ClassOverview[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [v, setV] = useState({
    nis: student?.nis ?? "",
    name: student?.name ?? "",
    gender: student?.gender ?? "L",
    class_id: student?.class_id ?? "none",
    address: student?.address ?? "",
    guardian_contact: student?.guardian_contact ?? "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        nis: v.nis.trim(),
        name: v.name.trim(),
        gender: v.gender,
        class_id: v.class_id === "none" ? null : v.class_id,
        address: v.address.trim(),
        guardian_contact: v.guardian_contact.trim(),
      };
      const { error } = student
        ? await supabase.from("students").update(payload).eq("id", student.id)
        : await supabase.from("students").insert(payload);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(student ? "Perubahan disimpan." : "Peserta didik ditambahkan.");
      await onSaved();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.nis.trim() || !v.name.trim()) {
      toast.error("NIS dan nama wajib diisi.");
      return;
    }
    save.mutate();
  };

  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{student ? "Edit Peserta Didik" : "Tambah Peserta Didik"}</DialogTitle>
          <DialogDescription>Lengkapi data di bawah ini, lalu simpan.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="nis">NIS</Label>
              <Input
                id="nis"
                required
                maxLength={20}
                value={v.nis}
                onChange={(e) => setV({ ...v, nis: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="name">Nama Lengkap</Label>
              <Input
                id="name"
                required
                maxLength={100}
                value={v.name}
                onChange={(e) => setV({ ...v, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="gender">Jenis Kelamin</Label>
              <Select value={v.gender} onValueChange={(gender) => setV({ ...v, gender })}>
                <SelectTrigger id="gender">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="L">Laki-laki</SelectItem>
                  <SelectItem value="P">Perempuan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="class">Kelas</Label>
              <Select value={v.class_id} onValueChange={(class_id) => setV({ ...v, class_id })}>
                <SelectTrigger id="class">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Belum ada kelas</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="address">Alamat</Label>
            <Textarea
              id="address"
              rows={2}
              maxLength={250}
              value={v.address}
              onChange={(e) => setV({ ...v, address: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="guardian">Kontak Wali</Label>
            <Input
              id="guardian"
              maxLength={30}
              placeholder="08xx-xxxx-xxxx"
              value={v.guardian_contact}
              onChange={(e) => setV({ ...v, guardian_contact: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
