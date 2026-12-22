import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { PAGE_SIZE, supabase, teachersQuery, type Teacher } from "@/lib/school";
import { errorMessage } from "@/lib/school-utils";
import { pageHead } from "@/lib/head";

const searchSchema = z.object({
  q: z.string().optional(),
  hal: z.number().default(1).catch(1),
});

export const Route = createFileRoute("/_authenticated/guru")({
  validateSearch: searchSchema,
  head: () => pageHead("Data Guru", "Kelola data guru: tambah, ubah, hapus, cari."),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: search.hal }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(teachersQuery(deps)),
  component: TeachersPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const fields = [
  { key: "nip", label: "NIP", max: 30, required: true },
  { key: "name", label: "Nama Guru", max: 100, required: true },
  { key: "subject", label: "Mata Pelajaran", max: 60, required: false },
  { key: "position", label: "Jabatan", max: 60, required: false },
  { key: "contact", label: "Kontak", max: 30, required: false },
] as const;

function TeachersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const page = Math.max(1, search.hal);
  const { data } = useSuspenseQuery(teachersQuery({ q: search.q ?? "", page }));
  const [form, setForm] = useState<{ teacher: Teacher | null } | null>(null);
  const [toDelete, setToDelete] = useState<Teacher | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["teachers"] }),
      queryClient.invalidateQueries({ queryKey: ["classes"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("teachers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Data guru dihapus.");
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
        title="Data Guru"
        description="Daftar guru beserta mata pelajaran, jabatan, dan kontak."
        actions={
          <Button onClick={() => setForm({ teacher: null })}>
            <Plus className="size-4" /> Tambah Guru
          </Button>
        }
      />
      <Panel>
        <div className="p-4">
          <SearchInput
            value={search.q ?? ""}
            placeholder="Cari nama, NIP, atau mapel…"
            onCommit={(q) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, q: q || undefined, hal: 1 }),
                replace: true,
              })
            }
          />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">No</TableHead>
              <TableHead>NIP</TableHead>
              <TableHead>Nama Guru</TableHead>
              <TableHead>Mata Pelajaran</TableHead>
              <TableHead>Jabatan</TableHead>
              <TableHead>Kontak</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.length === 0 ? (
              <EmptyRow colSpan={7} text="Tidak ada guru yang cocok." />
            ) : (
              data.rows.map((t, i) => (
                <TableRow key={t.id}>
                  <TableCell className="tabular-nums">{(page - 1) * PAGE_SIZE + i + 1}</TableCell>
                  <TableCell className="tabular-nums">{t.nip}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">{t.name}</TableCell>
                  <TableCell className="whitespace-nowrap">{t.subject || "–"}</TableCell>
                  <TableCell className="whitespace-nowrap">{t.position || "–"}</TableCell>
                  <TableCell className="whitespace-nowrap">{t.contact || "–"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${t.name}`}
                        onClick={() => setForm({ teacher: t })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={`Hapus ${t.name}`}
                        onClick={() => setToDelete(t)}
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
        <TeacherDialog
          key={form.teacher?.id ?? "baru"}
          teacher={form.teacher}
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

function TeacherDialog({
  teacher,
  onClose,
  onSaved,
}: {
  teacher: Teacher | null;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [v, setV] = useState({
    nip: teacher?.nip ?? "",
    name: teacher?.name ?? "",
    subject: teacher?.subject ?? "",
    position: teacher?.position ?? "",
    contact: teacher?.contact ?? "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        nip: v.nip.trim(),
        name: v.name.trim(),
        subject: v.subject.trim(),
        position: v.position.trim(),
        contact: v.contact.trim(),
      };
      const { error } = teacher
        ? await supabase.from("teachers").update(payload).eq("id", teacher.id)
        : await supabase.from("teachers").insert(payload);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(teacher ? "Perubahan disimpan." : "Guru ditambahkan.");
      await onSaved();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.nip.trim() || !v.name.trim()) {
      toast.error("NIP dan nama wajib diisi.");
      return;
    }
    save.mutate();
  };

  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{teacher ? "Edit Guru" : "Tambah Guru"}</DialogTitle>
          <DialogDescription>Lengkapi data di bawah ini, lalu simpan.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          {fields.map((f) => (
            <div key={f.key} className="grid gap-2">
              <Label htmlFor={f.key}>{f.label}</Label>
              <Input
                id={f.key}
                required={f.required}
                maxLength={f.max}
                value={v[f.key]}
                onChange={(e) => setV({ ...v, [f.key]: e.target.value })}
              />
            </div>
          ))}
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
