import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getPlatformFamily } from "@/lib/platform.functions";
import { refreshChannelVideos, bulkUpdateChannel, logBulkSyncRun, manualAddWhitelistChannel } from "@/lib/parent.functions";
import { upsertSyncSettings } from "@/lib/sync.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/plataforma/_console/familias/$familyId")({ component: FamilyDetail });

function FamilyDetail() {
  const { familyId } = Route.useParams();
  const qc = useQueryClient();
  const fn = useServerFn(getPlatformFamily);
  const { data } = useQuery({ queryKey: ["platform-family", familyId], queryFn: () => fn({ data: { familyId } }) });
  const [reason, setReason] = useState("");
  const refresh = useServerFn(refreshChannelVideos);
  const bulk = useServerFn(bulkUpdateChannel);
  const logBulk = useServerFn(logBulkSyncRun);
  const manual = useServerFn(manualAddWhitelistChannel);
  const sync = useServerFn(upsertSyncSettings);
  const [busy, setBusy] = useState<string | null>(null);
  const [mId, setMId] = useState(""); const [mName, setMName] = useState("");
  const reload = () => qc.invalidateQueries({ queryKey: ["platform-family", familyId] });
  const needReason = () => { if (reason.trim().length < 3) { toast.error("Escribe el motivo (mínimo 3 caracteres)."); return false; } return true; };
  const run = async (key: string, f: () => Promise<unknown>) => {
    if (!needReason()) return;
    setBusy(key);
    try { await f(); toast.success("Hecho"); reload(); } catch (e) { toast.error(e instanceof Error ? e.message : "Error"); } finally { setBusy(null); }
  };
  const bulkAll = () => run("bulk", async () => {
    const startedAt = new Date().toISOString();
    let videos = 0, units = 0; const errors: { channel: string; error: string }[] = [];
    for (const c of data?.channels ?? []) {
      try {
        const r = await bulk({ data: { familyId, reason, channelId: c.id, mode: "review", videoLimit: 200 } });
        videos += r.videosImported; units += r.unitsUsed;
      } catch (e) { errors.push({ channel: c.channel_name, error: e instanceof Error ? e.message : "error" }); }
    }
    await logBulk({ data: { familyId, reason, startedAt, channelsProcessed: data?.channels.length ?? 0, videosImported: videos, unitsUsed: units, errors } });
  });
  const setFreq = useMutation({
    mutationFn: (frequency: "off" | "biweekly") => sync({ data: { familyId, reason, frequency } }),
    onSuccess: () => { toast.success("Sincronización guardada"); reload(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Error"),
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <Link to="/plataforma/familias" className="text-sm underline text-muted-foreground">← Familias</Link>
      <h1 className="text-3xl font-display font-bold">Familia</h1>
      {!data ? <p className="text-muted-foreground">Cargando…</p> : (
        <>
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold mb-2">Miembros</h2>
            <ul className="text-sm space-y-1">{data.members.map((m, i) => <li key={i}>{m.email} — {m.role === "owner" ? "Titular" : "Adulto"}{m.status === "invited" ? " (invitación)" : ""}</li>)}</ul>
            <p className="text-sm mt-3">Acceso de soporte: {data.activeGrant ? `activo hasta ${new Date(data.activeGrant.expires_at).toLocaleString()}` : "no concedido"}</p>
          </section>
          {data.canOperate && (
            <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <h2 className="font-semibold">Acciones de canales (gastan cuota de YouTube)</h2>
              <p className="text-xs text-muted-foreground">Solo tocan canales y vídeos, nunca perfiles ni historial. Cada acción queda registrada con su motivo.</p>
              <div className="space-y-1"><Label htmlFor="reason">Motivo</Label><Input id="reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} /></div>
              <div className="flex items-center gap-3">
                <span className="text-sm">Sincronización automática</span>
                <Select value={data.sync.frequency === "off" ? "off" : "biweekly"} onValueChange={(v) => needReason() && setFreq.mutate(v as "off" | "biweekly")}>
                  <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="off">Desactivada</SelectItem><SelectItem value="biweekly">Cada 14 días</SelectItem></SelectContent>
                </Select>
                <Button variant="outline" disabled={!!busy} onClick={bulkAll}>{busy === "bulk" ? "Actualizando…" : "Actualizar todos los canales"}</Button>
              </div>
              <table className="w-full text-sm">
                <thead className="text-left text-muted-foreground"><tr><th className="py-1">Canal</th><th>Activo</th><th>Última sync</th><th /></tr></thead>
                <tbody>{data.channels.map((c) => (
                  <tr key={c.id} className="border-t border-border">
                    <td className="py-1">{c.channel_name}</td><td>{c.active ? "Sí" : "No"}</td>
                    <td>{c.last_synced_at ? new Date(c.last_synced_at).toLocaleDateString() : "—"}</td>
                    <td className="text-right"><Button size="sm" variant="ghost" disabled={!!busy} onClick={() => run(c.id, () => refresh({ data: { familyId, reason, channelId: c.id, videoLimit: 200 } }))}>{busy === c.id ? "…" : "Actualizar vídeos"}</Button></td>
                  </tr>
                ))}</tbody>
              </table>
              <form className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end" onSubmit={(e) => { e.preventDefault(); run("manual", () => manual({ data: { familyId, reason, youtube_channel_id: mId.trim(), channel_name: mName.trim() } })).then(() => { setMId(""); setMName(""); }); }}>
                <div className="space-y-1"><Label htmlFor="mid">ID de canal (añadir manualmente)</Label><Input id="mid" value={mId} onChange={(e) => setMId(e.target.value)} /></div>
                <div className="space-y-1"><Label htmlFor="mname">Nombre</Label><Input id="mname" value={mName} onChange={(e) => setMName(e.target.value)} /></div>
                <Button type="submit" disabled={!mId || !mName || !!busy}>Añadir</Button>
              </form>
            </section>
          )}
        </>
      )}
    </div>
  );
}
