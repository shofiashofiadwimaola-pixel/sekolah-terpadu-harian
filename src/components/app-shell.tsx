import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Search } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AppSidebar } from "@/components/app-sidebar";
import { supabase } from "@/integrations/supabase/client";

export function AppShell({
  email,
  isAdmin,
  children,
}: {
  email: string;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar isAdmin={isAdmin} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-card/90 px-3 backdrop-blur-sm sm:gap-3 sm:px-6">
            <SidebarTrigger aria-label="Buka atau tutup menu" />
            <form
              role="search"
              className="relative min-w-0 flex-1 sm:max-w-sm"
              onSubmit={(e) => {
                e.preventDefault();
                const q = text.trim();
                void navigate({ to: "/peserta-didik", search: q ? { q, hal: 1 } : { hal: 1 } });
                setText("");
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Cari peserta didik…"
                aria-label="Cari peserta didik di seluruh data"
                className="h-9 bg-background pl-9"
                maxLength={60}
              />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-2 text-sm">
              <div className="hidden min-w-0 text-right md:block">
                <p className="max-w-48 truncate font-medium text-foreground">{email}</p>
                <p className="text-xs text-muted-foreground">{isAdmin ? "Admin" : "Staf"}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          </header>
          <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
