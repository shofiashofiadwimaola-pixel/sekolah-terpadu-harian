import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sistem Manajemen Sekolah" },
      {
        name: "description",
        content: "Kelola data peserta didik, guru, kelas, kehadiran, dan laporan sekolah secara digital.",
      },
      { property: "og:title", content: "Sistem Manajemen Sekolah" },
      {
        property: "og:description",
        content: "Kelola data peserta didik, guru, kelas, kehadiran, dan laporan sekolah secara digital.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
