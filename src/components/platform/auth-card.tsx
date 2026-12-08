import type { ReactNode } from "react";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-screen grid place-items-center bg-background p-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 space-y-4">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">SafeTube · Consola</div>
        <h1 className="text-2xl font-display font-bold">{title}</h1>
        {children}
      </div>
    </div>
  );
}
