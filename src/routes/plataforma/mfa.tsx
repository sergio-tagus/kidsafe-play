import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/platform/auth-card";

/** Mandatory TOTP: enroll on first visit, verify on every sign-in. */
export const Route = createFileRoute("/plataforma/mfa")({ component: PlatformMfa });

function PlatformMfa() {
  const navigate = useNavigate();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) { navigate({ to: "/plataforma/login" }); return; }
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === "aal2") { navigate({ to: "/plataforma" }); return; }
      const { data: f } = await supabase.auth.mfa.listFactors();
      const verified = f?.totp?.find((x) => x.status === "verified");
      if (verified) { setFactorId(verified.id); setLoading(false); return; }
      // Remove half-finished enrollments, then enroll a new one.
      for (const x of f?.all ?? []) if (x.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: x.id });
      const { data: en, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `SafeTube ${Date.now()}` });
      if (error || !en) { setError(error?.message ?? "No se pudo iniciar la verificación"); setLoading(false); return; }
      setFactorId(en.id); setQr(en.totp.qr_code); setSecret(en.totp.secret); setLoading(false);
    })();
  }, [navigate]);

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId) return;
    setError(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
    if (error) { setError("Código incorrecto."); return; }
    navigate({ to: "/plataforma" });
  };

  return (
    <AuthCard title="Verificación en dos pasos">
      {loading ? <p className="text-sm text-muted-foreground">Cargando…</p> : (
        <form className="space-y-3" onSubmit={verify}>
          {qr && (
            <div className="space-y-2">
              <p className="text-sm">Escanea este código con tu app de autenticación (Google Authenticator, 1Password…).</p>
              <img src={qr} alt="Código QR de verificación" className="mx-auto w-44 h-44 bg-white rounded-lg p-2" />
              {secret && <p className="text-xs text-muted-foreground break-all">Clave: {secret}</p>}
            </div>
          )}
          <div className="space-y-1"><Label htmlFor="otp">Código de 6 dígitos</Label><Input id="otp" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} /></div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full">Verificar</Button>
        </form>
      )}
    </AuthCard>
  );
}
