import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPlatformOverview } from "@/lib/platform.functions";

export const Route = createFileRoute("/plataforma/_console/")({ component: Overview });

function Overview() {
  const fn = useServerFn(getPlatformOverview);
  const { data } = useQuery({ queryKey: ["platform-overview"], queryFn: () => fn() });
  const items = [
    ["Familias", data?.families], ["Activas 7 días", data?.active7], ["Activas 30 días", data?.active30],
    ["Perfiles", data?.profiles], ["Canales", data?.channels], ["Versión publicada", data?.version],
  ] as const;
  return (
    <div>
      <h1 className="text-3xl font-display font-bold mb-6">Resumen</h1>
      <div className="grid grid-cols-3 gap-4">
        {items.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-border bg-card p-5">
            <div className="text-sm text-muted-foreground">{k}</div>
            <div className="text-3xl font-display font-bold mt-1">{v ?? "…"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
