import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/platform/auth-card";

export const Route = createFileRoute("/plataforma/login")({ component: PlatformLogin });

function PlatformLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    // A parent session in this browser is replaced: the console never shares it.
    await supabase.auth.signOut({ scope: "local" });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setError("Email o contraseña incorrectos."); return; }
    navigate({ to: "/plataforma/mfa" });
  };
  const forgot = async () => {
    if (!email) { setError("Escribe tu email primero."); return; }
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/plataforma/invitacion` });
    setResetSent(true);
  };

  return (
    <AuthCard title="Acceso del equipo">
      <form className="space-y-3" onSubmit={submit}>
        <div className="space-y-1"><Label htmlFor="pe">Email</Label><Input id="pe" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="space-y-1"><Label htmlFor="pp">Contraseña</Label><Input id="pp" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>Entrar</Button>
      </form>
      <button type="button" className="text-xs text-muted-foreground underline" onClick={forgot}>He olvidado la contraseña</button>
      {resetSent && <p className="text-xs text-muted-foreground">Si el email pertenece al equipo, recibirás un enlace para fijar la contraseña.</p>}
      <p className="text-xs text-muted-foreground">Solo personal de SafeTube dado de alta por invitación. Las familias entran desde la app con Google.</p>
    </AuthCard>
  );
}
