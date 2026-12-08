import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { Gauge, LayoutDashboard, LifeBuoy, LogOut, Users, UserCog } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getPlatformMe } from "@/lib/platform.functions";
import { levelRank } from "@/lib/family-rules";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/plataforma/_console")({ component: ConsoleLayout });

const NAV = [
  { to: "/plataforma", label: "Resumen", icon: LayoutDashboard, min: "support", exact: true },
  { to: "/plataforma/familias", label: "Familias", icon: Users, min: "support" },
  { to: "/plataforma/soporte", label: "Soporte", icon: LifeBuoy, min: "support" },
  { to: "/plataforma/cuota", label: "Cuota YouTube", icon: Gauge, min: "operations" },
  { to: "/plataforma/personal", label: "Personal", icon: UserCog, min: "owner" },
] as const;

function ConsoleLayout() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const meFn = useServerFn(getPlatformMe);
  const { data: me, isLoading, isError } = useQuery({ queryKey: ["platform-me"], queryFn: () => meFn(), retry: false });

  useEffect(() => {
    if (isLoading) return;
    if (isError || !me || !me.password) { navigate({ to: "/plataforma/login" }); return; }
    if (me.aal !== "aal2") navigate({ to: "/plataforma/mfa" });
  }, [me, isLoading, isError, navigate]);

  if (isLoading || !me || !me.password || me.aal !== "aal2") {
    return <div className="min-h-screen grid place-items-center text-muted-foreground">Comprobando acceso…</div>;
  }
  if (!me.isStaff) {
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center space-y-3">
        <div>
          <p className="font-semibold">Esta cuenta no pertenece al equipo de SafeTube.</p>
          <Button className="mt-4" variant="outline" onClick={async () => { await supabase.auth.signOut({ scope: "local" }); navigate({ to: "/plataforma/login" }); }}>Salir</Button>
        </div>
      </div>
    );
  }
  const rank = levelRank(me.level);
  return (
    <div className="min-h-screen flex bg-background">
      <aside className="w-60 shrink-0 border-r border-border bg-sidebar p-4 flex flex-col">
        <div className="px-2 py-3 mb-4">
          <div className="font-display font-bold text-lg">SafeTube · Consola</div>
          <div className="text-xs text-muted-foreground truncate">{me.email} · {me.level}</div>
        </div>
        <nav className="flex-1 space-y-1">
          {NAV.filter((n) => rank >= levelRank(n.min)).map((n) => {
            const active = "exact" in n && n.exact ? path === n.to || path === `${n.to}/` : path.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold ${active ? "bg-primary text-primary-foreground" : "hover:bg-sidebar-accent"}`}>
                <n.icon className="w-4 h-4" /> {n.label}
              </Link>
            );
          })}
        </nav>
        <Button variant="outline" onClick={async () => { await supabase.auth.signOut({ scope: "local" }); navigate({ to: "/plataforma/login" }); }}>
          <LogOut className="w-4 h-4 mr-1" /> Salir
        </Button>
      </aside>
      <main className="flex-1 min-w-0 p-8">
        {me.legacyDual && (
          <div role="alert" className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
            Esta cuenta tiene doble identidad (también es titular de una familia). Crea una cuenta de plataforma dedicada desde «Personal» y retira la marca.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
