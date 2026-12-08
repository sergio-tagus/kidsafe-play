import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getQuotaSummary, listPlatformSyncRuns, setPlatformQuota } from "@/lib/platform.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/plataforma/_console/cuota")({ component: Quota });

function Quota() {
  const qc = useQueryClient();
  const sumFn = useServerFn(getQuotaSummary);
  const runsFn = useServerFn(listPlatformSyncRuns);
  const setFn = useServerFn(setPlatformQuota);
  const { data } = useQuery({ queryKey: ["platform-quota"], queryFn: () => sumFn({ data: { days: 30 } }) });
  const { data: runs = [] } = useQuery({ queryKey: ["platform-runs"], queryFn: () => runsFn() });
  const [q, setQ] = useState("");
  const save = useMutation({
    mutationFn: () => setFn({ data: { dailyQuota: Number(q) } }),
    onSuccess: () => { toast.success("Cuota guardada"); setQ(""); qc.invalidateQueries({ queryKey: ["platform-quota"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Error"),
  });
  const max = Math.max(data?.dailyQuota ?? 10000, ...(data?.byDay ?? []).map((d) => d.units));
  return (
    <div className="space-y-8 max-w-5xl">
      <h1 className="text-3xl font-display font-bold">Cuota YouTube</h1>
      <div className="grid grid-cols-3 gap-4">
        <Stat k="Hoy" v={`${data?.todayUnits ?? 0} / ${data?.dailyQuota ?? 10000}`} />
        <Stat k="Últimos 30 días" v={String(data?.totalUnits ?? 0)} />
        <Stat k="Cuota diaria" v={String(data?.dailyQuota ?? 10000)} />
      </div>
      <section>
        <h2 className="font-semibold mb-2">Uso diario frente a la cuota</h2>
        <div className="flex items-end gap-1 h-40 border-b border-border relative">
          {(data?.byDay ?? []).map((d) => (
            <div key={d.day} title={`${d.day}: ${d.units}`} className={`flex-1 rounded-t ${d.units > (data?.dailyQuota ?? 10000) ? "bg-destructive" : "bg-primary"}`} style={{ height: `${(d.units / max) * 100}%` }} />
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-semibold mb-2">Por operación</h2>
        <table className="w-full text-sm"><thead className="text-left text-muted-foreground"><tr><th>Operación</th><th>Unidades</th><th>Llamadas</th></tr></thead>
          <tbody>{(data?.byOperation ?? []).map((o) => <tr key={o.operation} className="border-t border-border"><td className="py-1">{o.operation}</td><td>{o.units}</td><td>{o.calls}</td></tr>)}</tbody></table>
      </section>
      <form className="flex gap-2 max-w-sm" onSubmit={(e) => { e.preventDefault(); if (q) save.mutate(); }}>
        <Input type="number" min={100} placeholder="Nueva cuota diaria" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button type="submit">Guardar</Button>
      </form>
      <section>
        <h2 className="font-semibold mb-2">Últimas sincronizaciones</h2>
        <table className="w-full text-sm"><thead className="text-left text-muted-foreground"><tr><th>Fecha</th><th>Origen</th><th>Canales</th><th>Vídeos</th><th>Unidades</th></tr></thead>
          <tbody>{runs.map((r) => <tr key={r.id} className="border-t border-border"><td className="py-1">{new Date(r.started_at).toLocaleString()}</td><td>{r.source}</td><td>{r.channels_processed}</td><td>{r.videos_imported}</td><td>{r.units_used}</td></tr>)}</tbody></table>
      </section>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return <div className="rounded-2xl border border-border bg-card p-5"><div className="text-sm text-muted-foreground">{k}</div><div className="text-2xl font-display font-bold mt-1">{v}</div></div>;
}
