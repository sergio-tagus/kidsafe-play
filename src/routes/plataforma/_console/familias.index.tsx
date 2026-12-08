import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listPlatformFamilies } from "@/lib/platform.functions";

export const Route = createFileRoute("/plataforma/_console/familias/")({ component: Families });

function Families() {
  const fn = useServerFn(listPlatformFamilies);
  const { data = [], isLoading } = useQuery({ queryKey: ["platform-families"], queryFn: () => fn() });
  return (
    <div>
      <h1 className="text-3xl font-display font-bold mb-2">Familias</h1>
      <p className="text-sm text-muted-foreground mb-6">Solo datos de plataforma: sin nombres de niños ni historial. Abrir una familia queda registrado.</p>
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr><th className="py-2">Titular</th><th>Adultos</th><th>Perfiles</th><th>Canales</th><th>Plan</th><th>Última actividad</th><th>Cuota 30 d</th></tr>
        </thead>
        <tbody>
          {isLoading && <tr><td colSpan={7} className="py-4 text-muted-foreground">Cargando…</td></tr>}
          {data.map((f) => (
            <tr key={f.familyId} className="border-t border-border">
              <td className="py-2"><Link to="/plataforma/familias/$familyId" params={{ familyId: f.familyId }} className="underline">{f.ownerEmail || f.familyId}</Link></td>
              <td>{f.adults}</td><td>{f.profiles}</td><td>{f.channels}</td><td>{f.plan}</td>
              <td>{f.lastActive ? new Date(f.lastActive).toLocaleDateString() : "—"}</td><td>{f.quota30}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
