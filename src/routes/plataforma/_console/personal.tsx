import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { closeLegacyLinkedSessions, inviteStaff, listStaff, updateStaff } from "@/lib/platform.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/plataforma/_console/personal")({ component: Staff });

const ERR: Record<string, string> = {
  self_change: "No puedes cambiar tu propio nivel ni estado.",
  last_owner: "La plataforma debe conservar al menos un owner activo.",
  boundary: "Una cuenta de familia no puede ser personal de plataforma.",
  family_account: "Ese email ya es una cuenta de familia. Usa un email dedicado.",
};

function Staff() {
  const qc = useQueryClient();
  const listFn = useServerFn(listStaff);
  const inviteFn = useServerFn(inviteStaff);
  const updFn = useServerFn(updateStaff);
  const closeFn = useServerFn(closeLegacyLinkedSessions);
  const { data } = useQuery({ queryKey: ["platform-staff"], queryFn: () => listFn() });
  const [email, setEmail] = useState("");
  const [level, setLevel] = useState<"support" | "operations" | "owner">("support");
  const onErr = (e: unknown) => toast.error(ERR[e instanceof Error ? e.message : ""] ?? (e instanceof Error ? e.message : "Error"));
  const reload = () => qc.invalidateQueries({ queryKey: ["platform-staff"] });
  const invite = useMutation({
    mutationFn: () => inviteFn({ data: { email, level, redirectTo: `${window.location.origin}/plataforma/invitacion` } }),
    onSuccess: (r) => { toast.success(r.emailSent ? "Invitación enviada" : "Alta hecha; el email no se pudo enviar, usa «He olvidado la contraseña»."); setEmail(""); reload(); },
    onError: onErr,
  });
  const upd = useMutation({
    mutationFn: (v: { userId: string; level?: "support" | "operations" | "owner"; status?: "active" | "suspended"; clearLegacy?: boolean }) => updFn({ data: v }),
    onSuccess: () => { toast.success("Guardado"); reload(); },
    onError: onErr,
  });
  const close = useMutation({
    mutationFn: () => closeFn(),
    onSuccess: () => { toast.success("Las sesiones antiguas de adultos se cerrarán en su próximo uso."); reload(); },
    onError: onErr,
  });
  return (
    <div className="space-y-8 max-w-4xl">
      <h1 className="text-3xl font-display font-bold">Personal</h1>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (email) invite.mutate(); }}>
        <Input type="email" placeholder="email dedicado del equipo" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Select value={level} onValueChange={(v) => setLevel(v as typeof level)}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="support">support</SelectItem><SelectItem value="operations">operations</SelectItem><SelectItem value="owner">owner</SelectItem></SelectContent>
        </Select>
        <Button type="submit" disabled={invite.isPending}>Dar de alta</Button>
      </form>
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground"><tr><th className="py-2">Email</th><th>Nivel</th><th>Estado</th><th /></tr></thead>
        <tbody>{(data?.staff ?? []).map((s) => {
          const me = s.user_id === data?.me;
          return (
            <tr key={s.user_id} className="border-t border-border">
              <td className="py-2">{s.email}{me ? " (tú)" : ""}{s.legacy_dual_identity ? " · doble identidad" : ""}</td>
              <td>
                <Select value={s.level} disabled={me} onValueChange={(v) => upd.mutate({ userId: s.user_id, level: v as "support" | "operations" | "owner" })}>
                  <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="support">support</SelectItem><SelectItem value="operations">operations</SelectItem><SelectItem value="owner">owner</SelectItem></SelectContent>
                </Select>
              </td>
              <td>{s.status}</td>
              <td className="text-right space-x-1">
                {!me && (s.status === "active"
                  ? <Button size="sm" variant="outline" onClick={() => upd.mutate({ userId: s.user_id, status: "suspended" })}>Suspender</Button>
                  : <Button size="sm" variant="outline" onClick={() => upd.mutate({ userId: s.user_id, status: "active" })}>Reactivar</Button>)}
                {s.legacy_dual_identity && !me && <Button size="sm" variant="ghost" onClick={() => upd.mutate({ userId: s.user_id, clearLegacy: true })}>Retirar doble identidad</Button>}
              </td>
            </tr>
          );
        })}</tbody>
      </table>
      <section className="rounded-2xl border border-border bg-card p-5 space-y-2">
        <h2 className="font-semibold">Sesiones antiguas de adultos</h2>
        <p className="text-sm text-muted-foreground">Tras publicar, pulsa aquí para cerrar las sesiones con las que los adultos vinculados entraban en la cuenta del titular. Las sesiones de Google del titular se mantienen.</p>
        <p className="text-xs text-muted-foreground">Último cierre: {data?.legacyCutoffAt ? new Date(data.legacyCutoffAt).toLocaleString() : "nunca"}</p>
        <Button variant="outline" onClick={() => close.mutate()}>Cerrar sesiones antiguas</Button>
      </section>
    </div>
  );
}
