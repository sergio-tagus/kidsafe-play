import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/platform/auth-card";

/** Landing page of the staff invitation / password-reset email. */
export const Route = createFileRoute("/plataforma/invitacion")({ component: PlatformInvite });

function PlatformInvite() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setReady(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 12) { setError("Mínimo 12 caracteres."); return; }
    if (pw !== pw2) { setError("Las contraseñas no coinciden."); return; }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setError(error.message); return; }
    await supabase.auth.signOut({ scope: "local" });
    navigate({ to: "/plataforma/login" });
  };
  return (
    <AuthCard title="Fija tu contraseña">
      {!ready ? <p className="text-sm text-muted-foreground">Abre esta página desde el enlace del email de invitación.</p> : (
        <form className="space-y-3" onSubmit={submit}>
          <div className="space-y-1"><Label htmlFor="n1">Nueva contraseña</Label><Input id="n1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <div className="space-y-1"><Label htmlFor="n2">Repítela</Label><Input id="n2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full">Guardar y entrar</Button>
          <p className="text-xs text-muted-foreground">Después entrarás con email y contraseña y activarás la verificación en dos pasos.</p>
        </form>
      )}
    </AuthCard>
  );
}
