import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
  EmptyRow,
  PageHeader,
  Panel,
  RouteError,
  RouteNotFound,
} from "@/components/shared";
import {
  classOverviewQuery,
  supabase,
  teacherOptionsQuery,
  type ClassOverview,
} from "@/lib/school";
import { errorMessage } from "@/lib/school-utils";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/kelas")({
  head: () => pageHead("Data Kelas", "Kelola nama kelas, tingkat, wali kelas, dan jumlah peserta didik."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(classOverviewQuery),
      context.queryClient.ensureQueryData(teacherOptionsQuery),
    ]);
  },
  component: ClassesPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function ClassesPage() {
  const queryClient = useQueryClient();
  const { data: classes } = useSuspenseQuery(classOverviewQuery);
  const { data: teachers } = useSuspenseQuery(teacherOptionsQuery);
  const [form, setForm] = useState<{ item: ClassOverview | null } | null>(null);
  const [toDelete, setToDelete] = useState<ClassOverview | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["classes"] }),
      queryClient.invalidateQueries({ queryKey: ["students"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("classes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Kelas dihapus.");
      setToDelete(null);
      await refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <PageHeader
        title="Data Kelas"
        description="Daftar kelas, wali kelas, dan jumlah peserta didik."
        actions={
          <Button onClick={() => setForm({ item: null })}>
            <Plus className="size-4" /> Tambah Kelas
          </Button>
        }
      />
      <Panel>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">No</TableHead>
              <TableHead>Nama Kelas</TableHead>
              <TableHead>Tingkat</TableHead>
              <TableHead>Wali Kelas</TableHead>
              <TableHead className="text-right">Jumlah Peserta Didik</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {classes.length === 0 ? (
              <EmptyRow colSpan={6} text="Belum ada kelas." />
            ) : (
              classes.map((c, i) => (
                <TableRow key={c.id}>
                  <TableCell className="tabular-nums">{i + 1}</TableCell>
                  <TableCell className="whitespace-nowrap font-medium">{c.name}</TableCell>
                  <TableCell>{c.level || "–"}</TableCell>
                  <TableCell className="whitespace-nowrap">{c.homeroom_teacher_name ?? "–"}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.student_count}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${c.name}`}
                        onClick={() => setForm({ item: c })}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        aria-label={`Hapus ${c.name}`}
                        onClick={() => setToDelete(c)}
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
      </Panel>

      {form ? (
        <ClassDialog
          key={form.item?.id ?? "baru"}
          item={form.item}
          teachers={teachers}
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

function ClassDialog({
  item,
  teachers,
  onClose,
  onSaved,
}: {
  item: ClassOverview | null;
  teachers: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [v, setV] = useState({
    name: item?.name ?? "",
    level: item?.level ?? "",
    teacher: item?.homeroom_teacher_id ?? "none",
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: v.name.trim(),
        level: v.level.trim(),
        homeroom_teacher_id: v.teacher === "none" ? null : v.teacher,
      };
      const { error } = item
        ? await supabase.from("classes").update(payload).eq("id", item.id)
        : await supabase.from("classes").insert(payload);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(item ? "Perubahan disimpan." : "Kelas ditambahkan.");
      await onSaved();
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) {
      toast.error("Nama kelas wajib diisi.");
      return;
    }
    save.mutate();
  };

  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? "Edit Kelas" : "Tambah Kelas"}</DialogTitle>
          <DialogDescription>
            Jumlah peserta didik dihitung otomatis dari Data Peserta Didik.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="class-name">Nama Kelas</Label>
            <Input
              id="class-name"
              required
              maxLength={30}
              placeholder="Contoh: VII C"
              value={v.name}
              onChange={(e) => setV({ ...v, name: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="class-level">Tingkat</Label>
            <Input
              id="class-level"
              maxLength={20}
              placeholder="Contoh: VII"
              value={v.level}
              onChange={(e) => setV({ ...v, level: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="class-teacher">Wali Kelas</Label>
            <Select value={v.teacher} onValueChange={(teacher) => setV({ ...v, teacher })}>
              <SelectTrigger id="class-teacher">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Belum ditentukan</SelectItem>
                {teachers.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
