import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import { touchActivity } from "@/lib/sync.functions";
import { getFamilyMe } from "@/lib/family.functions";

type SessionCtx = {
  session: Session | null;
  loading: boolean;
  activeChildId: string | null;
  setActiveChildId: (id: string | null) => void;
  signOut: () => Promise<void>;
};

const Ctx = createContext<SessionCtx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeChildId, setActiveChildIdState] = useState<string | null>(null);

  useEffect(() => {
    let touched = false;
    /** Mark the account as active so automatic sync stays on (or resumes). */
    const markActive = () => {
      if (touched) return;
      touched = true;
      touchActivity().catch(() => {});
    };

    /**
     * Parent/kid sessions only: close sessions the family gate refuses
     * (old shared magic-link sessions, password sessions). The console manages its own.
     */
    const checkLinked = async (_s: Session) => {
      if (window.location.pathname.startsWith("/plataforma")) return;
      try {
        const r = await getFamilyMe();
        if (!r.ok && (r.error === "relogin_required" || r.error === "password_session")) {
          sessionStorage.setItem("safetube.reloginReason", r.error);
          await supabase.auth.signOut({ scope: "local" });
        }
      } catch {
        // best-effort
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
      if (data.session) {
        markActive();
        void checkLinked(data.session);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_IN" && s) {
        markActive();
        setTimeout(() => void checkLinked(s), 0);
      }
      if (event === "SIGNED_OUT") localStorage.removeItem("safetube.linkedEmail");
    });
    const stored = typeof window !== "undefined" ? localStorage.getItem("safetube.childId") : null;
    if (stored) setActiveChildIdState(stored);
    return () => sub.subscription.unsubscribe();
  }, []);

  const setActiveChildId = (id: string | null) => {
    setActiveChildIdState(id);
    if (typeof window !== "undefined") {
      if (id) localStorage.setItem("safetube.childId", id);
      else localStorage.removeItem("safetube.childId");
    }
  };

  const signOut = async () => {
    setActiveChildId(null);
    await supabase.auth.signOut();
  };

  return (
    <Ctx.Provider value={{ session, loading, activeChildId, setActiveChildId, signOut }}>{children}</Ctx.Provider>
  );
}

export function useSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSession outside provider");
  return ctx;
}
