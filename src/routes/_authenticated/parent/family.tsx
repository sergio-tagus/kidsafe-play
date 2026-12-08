import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Crown, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { ParentShell } from "@/components/parent-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useI18n } from "@/lib/i18n";
import { handleParentActionError } from "@/lib/parent-locked";
import {
  grantSupportAccess, inviteAdult, listFamilyAdults, listSupportAccess, removeAdult, revokeSupportAccess, transferOwnership,
} from "@/lib/family.functions";
import { MAX_FAMILY_ADULTS } from "@/lib/family-rules";

export const Route = createFileRoute("/_authenticated/parent/family")({
  head: () => ({ meta: [{ title: "Adultos de la familia — SafeTube Kids" }] }),
  component: FamilyPage,
});

const TXT = {
  es: {
    title: "Adultos de la familia", desc: "Invita hasta 3 adultos. Cada uno entra con su propia cuenta de Google y gestiona perfiles, canales, categorías, límites e historial. Solo el titular invita, cambia el PIN, transfiere la titularidad y concede acceso de soporte.",
    owner: "Titular", adult: "Adulto", pending: "Invitación pendiente", you: "(tú)", invite: "Invitar", invited: "Invitación guardada. Pídele que entre con ese email de Google.", removed: "Adulto retirado",
    makeOwner: "Hacer titular", transferTitle: "¿Transferir la titularidad?", transferDesc: "Esta persona pasará a ser la titular y tú quedarás como adulto. No se puede deshacer sin su ayuda.", yes: "Sí, transferir", no: "Cancelar", transferred: "Titularidad transferida",
    onlyOwner: "Solo el titular puede invitar o retirar adultos.",
    support: "Acceso de soporte", supportDesc: "Permite al equipo de SafeTube ver (solo lectura) los datos de tu familia durante un tiempo limitado. Puedes retirarlo cuando quieras.",
    reason: "Motivo (opcional)", hours: "Duración", grant: "Conceder acceso", granted: "Acceso de soporte concedido", revoke: "Retirar", revoked: "Acceso retirado", active: "Activo hasta", none: "Sin acceso de soporte activo.",
    log: "Quién entró y cuándo", logEmpty: "Nadie del equipo ha entrado.", start: "Entró", end: "Salió",
    err: { limit: "Máximo 3 adultos además del titular", self: "Es tu propio email", duplicate: "Ya está invitado", taken: "Ese email ya pertenece a otra familia", hasData: "Esa cuenta ya tiene hijos o canales propios", platform_account: "Ese email es una cuenta del equipo de SafeTube", owner_only: "Solo el titular puede hacer esto" },
  },
  en: {
    title: "Family adults", desc: "Invite up to 3 adults. Each signs in with their own Google account and manages profiles, channels, categories, limits and history. Only the account holder invites, changes the PIN, transfers ownership and grants support access.",
    owner: "Account holder", adult: "Adult", pending: "Invitation pending", you: "(you)", invite: "Invite", invited: "Invitation saved. Ask them to sign in with that Google email.", removed: "Adult removed",
    makeOwner: "Make holder", transferTitle: "Transfer ownership?", transferDesc: "This person becomes the account holder and you become an adult. It can't be undone without their help.", yes: "Yes, transfer", no: "Cancel", transferred: "Ownership transferred",
    onlyOwner: "Only the account holder can invite or remove adults.",
    support: "Support access", supportDesc: "Lets the SafeTube team view (read-only) your family's data for a limited time. You can revoke it at any time.",
    reason: "Reason (optional)", hours: "Duration", grant: "Grant access", granted: "Support access granted", revoke: "Revoke", revoked: "Access revoked", active: "Active until", none: "No active support access.",
    log: "Who entered and when", logEmpty: "Nobody from the team has entered.", start: "Entered", end: "Left",
    err: { limit: "Maximum 3 adults besides the holder", self: "That's your own email", duplicate: "Already invited", taken: "That email belongs to another family", hasData: "That account already has its own kids or channels", platform_account: "That email is a SafeTube team account", owner_only: "Only the account holder can do this" },
  },
  pt: {
    title: "Adultos da família", desc: "Convide até 3 adultos. Cada um entra com a sua própria conta Google e gere perfis, canais, categorias, limites e histórico. Só o titular convida, muda o PIN, transfere a titularidade e concede acesso de suporte.",
    owner: "Titular", adult: "Adulto", pending: "Convite pendente", you: "(você)", invite: "Convidar", invited: "Convite guardado. Peça-lhe que entre com esse email Google.", removed: "Adulto removido",
    makeOwner: "Tornar titular", transferTitle: "Transferir a titularidade?", transferDesc: "Esta pessoa passa a ser titular e você fica como adulto. Não se pode desfazer sem a ajuda dela.", yes: "Sim, transferir", no: "Cancelar", transferred: "Titularidade transferida",
    onlyOwner: "Só o titular pode convidar ou remover adultos.",
    support: "Acesso de suporte", supportDesc: "Permite à equipa SafeTube ver (só leitura) os dados da sua família por tempo limitado. Pode retirá-lo quando quiser.",
    reason: "Motivo (opcional)", hours: "Duração", grant: "Conceder acesso", granted: "Acesso de suporte concedido", revoke: "Retirar", revoked: "Acesso retirado", active: "Ativo até", none: "Sem acesso de suporte ativo.",
    log: "Quem entrou e quando", logEmpty: "Ninguém da equipa entrou.", start: "Entrou", end: "Saiu",
    err: { limit: "Máximo 3 adultos além do titular", self: "É o seu próprio email", duplicate: "Já está convidado", taken: "Esse email pertence a outra família", hasData: "Essa conta já tem filhos ou canais próprios", platform_account: "Esse email é uma conta da equipa SafeTube", owner_only: "Só o titular pode fazer isto" },
  },
};

function FamilyPage() {
  const { lang } = useI18n();
  const T = TXT[lang as keyof typeof TXT] ?? TXT.es;
  const qc = useQueryClient();
  const listFn = useServerFn(listFamilyAdults);
  const inviteFn = useServerFn(inviteAdult);
  const removeFn = useServerFn(removeAdult);
  const transferFn = useServerFn(transferOwnership);
  const [email, setEmail] = useState("");
  const [transferTo, setTransferTo] = useState<string | null>(null);
  const { data } = useQuery({ queryKey: ["family-adults"], queryFn: () => listFn() });
  const isOwner = data?.myRole === "owner";
  const members = data?.members ?? [];
  const adults = members.filter((m) => m.role === "adult");
  const onErr = (e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e);
    const known = (T.err as Record<string, string>)[msg];
    if (known) toast.error(known); else handleParentActionError(e);
  };
  const refresh = () => qc.invalidateQueries({ queryKey: ["family-adults"] });
  const invite = useMutation({
    mutationFn: () => inviteFn({ data: { email } }),
    onSuccess: () => { setEmail(""); toast.success(T.invited); refresh(); },
    onError: onErr,
  });
  const remove = useMutation({
    mutationFn: (id: string) => removeFn({ data: { id } }),
    onSuccess: () => { toast.success(T.removed); refresh(); },
    onError: onErr,
  });
  const transfer = useMutation({
    mutationFn: (toUserId: string) => transferFn({ data: { toUserId } }),
    onSuccess: () => { toast.success(T.transferred); setTransferTo(null); refresh(); qc.invalidateQueries({ queryKey: ["family-me"] }); },
    onError: onErr,
  });

  return (
    <ParentShell>
      <div className="max-w-2xl space-y-8">
        <div>
          <h1 className="text-3xl font-display font-bold">{T.title}</h1>
          <p className="text-muted-foreground mt-1">{T.desc}</p>
        </div>
        {isOwner ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (email) invite.mutate(); }}>
            <Input type="email" placeholder="email@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" disabled={invite.isPending || adults.length >= MAX_FAMILY_ADULTS}>{T.invite}</Button>
          </form>
        ) : data ? (
          <p className="text-sm text-muted-foreground">{T.onlyOwner}</p>
        ) : null}
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3">
              {m.role === "owner" ? <Crown className="w-5 h-5 text-amber-400" /> : <UserRound className="w-5 h-5 text-muted-foreground" />}
              <div className="min-w-0">
                <div className="font-semibold truncate">{m.email} {m.userId === data?.me ? T.you : ""}</div>
                <div className="flex gap-2 mt-1">
                  <Badge variant={m.role === "owner" ? "default" : "secondary"}>{m.role === "owner" ? T.owner : T.adult}</Badge>
                  {m.status === "invited" && <Badge variant="outline">{T.pending}</Badge>}
                </div>
              </div>
              {isOwner && m.role === "adult" ? (
                <div className="flex gap-1 shrink-0">
                  {m.status === "active" && m.userId && (
                    <Button variant="ghost" size="sm" onClick={() => setTransferTo(m.userId)}>{T.makeOwner}</Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => remove.mutate(m.id)} aria-label="remove">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ) : <span />}
            </li>
          ))}
        </ul>
        {isOwner && <SupportAccessCard T={T} onErr={onErr} />}
      </div>
      <AlertDialog open={!!transferTo} onOpenChange={(o) => !o && setTransferTo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{T.transferTitle}</AlertDialogTitle>
            <AlertDialogDescription>{T.transferDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{T.no}</AlertDialogCancel>
            <AlertDialogAction onClick={() => transferTo && transfer.mutate(transferTo)}>{T.yes}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ParentShell>
  );
}

function SupportAccessCard({ T, onErr }: { T: (typeof TXT)["es"]; onErr: (e: unknown) => void }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listSupportAccess);
  const grantFn = useServerFn(grantSupportAccess);
  const revokeFn = useServerFn(revokeSupportAccess);
  const [hours, setHours] = useState("24");
  const [reason, setReason] = useState("");
  const { data } = useQuery({ queryKey: ["support-access"], queryFn: () => listFn() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["support-access"] });
  const grant = useMutation({
    mutationFn: () => grantFn({ data: { hours: Number(hours), reason: reason || undefined } }),
    onSuccess: () => { toast.success(T.granted); setReason(""); refresh(); },
    onError: onErr,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => revokeFn({ data: { id } }),
    onSuccess: () => { toast.success(T.revoked); refresh(); },
    onError: onErr,
  });
  const active = (data?.grants ?? []).filter((g) => g.active);
  const fmt = (d: string) => new Date(d).toLocaleString();
  return (
    <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center gap-2"><ShieldCheck className="w-5 h-5 text-primary" /><h2 className="text-xl font-display font-bold">{T.support}</h2></div>
      <p className="text-sm text-muted-foreground">{T.supportDesc}</p>
      {active.length ? active.map((g) => (
        <div key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-muted/40 p-3">
          <div className="text-sm">{T.active} <b>{fmt(g.expires_at)}</b>{g.reason ? ` — ${g.reason}` : ""}</div>
          <Button variant="outline" size="sm" onClick={() => revoke.mutate(g.id)}>{T.revoke}</Button>
        </div>
      )) : <p className="text-sm">{T.none}</p>}
      <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); grant.mutate(); }}>
        <Input placeholder={T.reason} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        <Select value={hours} onValueChange={setHours}>
          <SelectTrigger className="w-28" aria-label={T.hours}><SelectValue /></SelectTrigger>
          <SelectContent>
            {["1", "4", "24", "48", "72"].map((h) => <SelectItem key={h} value={h}>{h} h</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="submit" disabled={grant.isPending}>{T.grant}</Button>
      </form>
      <div>
        <h3 className="font-semibold mb-2">{T.log}</h3>
        {(data?.entries ?? []).length ? (
          <ul className="text-sm space-y-1">
            {data!.entries.map((e) => (
              <li key={e.id}>{fmt(e.at)} — {e.action === "support_session_start" ? T.start : T.end}: {e.who}</li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">{T.logEmpty}</p>}
      </div>
    </section>
  );
}
