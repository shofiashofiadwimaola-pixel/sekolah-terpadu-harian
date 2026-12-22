import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: () => ({ user: { id: "", email: "uji@sekolah.test" }, isAdmin: false }),
  component: Layout,
});

function Layout() {
  const { user, isAdmin } = Route.useRouteContext();
  return (
    <AppShell email={user.email} isAdmin={isAdmin}>
      <Outlet />
    </AppShell>
  );
}
