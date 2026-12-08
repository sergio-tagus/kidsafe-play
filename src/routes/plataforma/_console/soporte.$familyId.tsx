import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { endSupportSession, getSupportView, startSupportSession } from "@/lib/platform.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/plataforma/_console/soporte/$familyId")({ component: SupportSession });

type View = Awaited<ReturnType<typeof getSupportView>>;

function SupportSession() {
  const { familyId } = Route.useParams();
  const startFn = useServerFn(startSupportSession);
  const endFn = useServerFn(endSupportSession);
  const viewFn = useServerFn(getSupportView);
  const [reason, setReason] = useState("");
  const [view, setView] = useState<View | null>(null);

  useEffect(() => {
    if (!view) return;
    const end = () => { void endFn({ data: { familyId } }); };
    window.addEventListener("beforeunload", end);
    return () => { window.removeEventListener("beforeunload", end); end(); };
  }, [view, familyId, endFn]);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await startFn({ data: { familyId, reason } });
      setView(await viewFn({ data: { familyId } }));
    } catch (err) {
      toast.error(err instanceof Error && err.message === "no_support_grant" ? "La familia no tiene una concesión de soporte vigente." : "No se pudo entrar");
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <Link to="/plataforma/soporte" className="text-sm underline text-muted-foreground">← Soporte</Link>
      {!view ? (
        <form className="space-y-3 max-w-md" onSubmit={start}>
          <h1 className="text-2xl font-display font-bold">Entrar en modo soporte</h1>
          <p className="text-sm text-muted-foreground">Acceso de solo lectura. El titular verá quién entró y cuándo.</p>
          <Input placeholder="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} required />
          <Button type="submit">Entrar</Button>
        </form>
      ) : (
        <>
          <div role="alert" className="sticky top-0 z-10 rounded-xl border border-sky-500/40 bg-sky-500/15 p-3 text-sm font-semibold">
            Modo soporte · solo lectura · esta sesión queda registrada y el titular la verá.
            <Button size="sm" variant="outline" className="ml-3" onClick={() => setView(null)}>Salir</Button>
          </div>
          <section><h2 className="font-semibold mb-2">Perfiles</h2>
            <ul className="text-sm space-y-1">{view.kids.map((k) => <li key={k.id}>{k.avatar_emoji} {k.profile_name}{k.age ? `, ${k.age} años` : ""} — {k.daily_screen_time_minutes} min/día</li>)}</ul>
          </section>
          <section><h2 className="font-semibold mb-2">Canales ({view.channels.length})</h2>
            <ul className="text-sm grid grid-cols-2 gap-1">{view.channels.map((c) => <li key={c.id}>{c.channel_name} · {c.category} · {c.active ? "activo" : "inactivo"}</li>)}</ul>
          </section>
          <section><h2 className="font-semibold mb-2">Categorías propias</h2>
            <p className="text-sm">{view.categories.map((c) => c.name_es).join(", ") || "—"}</p>
          </section>
          <section><h2 className="font-semibold mb-2">Historial reciente</h2>
            <ul className="text-sm space-y-1">{view.history.map((h, i) => <li key={i}>{new Date(h.watched_at).toLocaleString()} — {h.youtube_video_id}</li>)}</ul>
          </section>
        </>
      )}
    </div>
  );
}
