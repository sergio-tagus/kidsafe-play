import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listActiveSupportGrants } from "@/lib/platform.functions";

export const Route = createFileRoute("/plataforma/_console/soporte/")({ component: Support });

function Support() {
  const fn = useServerFn(listActiveSupportGrants);
  const { data } = useQuery({ queryKey: ["platform-support"], queryFn: () => fn() });
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-display font-bold">Soporte</h1>
      <section>
        <h2 className="font-semibold mb-2">Concesiones activas</h2>
        {(data?.grants ?? []).length === 0 ? <p className="text-sm text-muted-foreground">Ninguna familia ha concedido acceso ahora mismo.</p> : (
          <ul className="space-y-2">{data!.grants.map((g) => (
            <li key={g.id} className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
              <span className="text-sm">{g.ownerEmail} — hasta {new Date(g.expires_at).toLocaleString()}{g.reason ? ` — ${g.reason}` : ""}</span>
              <Link to="/plataforma/soporte/$familyId" params={{ familyId: g.family_id }} className="text-sm underline">Entrar (solo lectura)</Link>
            </li>
          ))}</ul>
        )}
      </section>
      <section>
        <h2 className="font-semibold mb-2">Sesiones recientes</h2>
        <ul className="text-sm space-y-1">{(data?.sessions ?? []).map((s) => (
          <li key={s.id}>{new Date(s.created_at).toLocaleString()} — {s.actorEmail} ({s.actor_level}) {s.action === "support_session_start" ? "entró en" : "salió de"} {s.ownerEmail}{s.reason ? ` — ${s.reason}` : ""}</li>
        ))}</ul>
      </section>
    </div>
  );
}
