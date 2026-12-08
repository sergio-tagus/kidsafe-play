import { createFileRoute, Outlet } from "@tanstack/react-router";

/** SafeTube platform console: desktop-only, separate from the parent panel. */
export const Route = createFileRoute("/plataforma")({
  head: () => ({ meta: [{ title: "Consola SafeTube" }, { name: "robots", content: "noindex" }] }),
  component: () => <Outlet />,
});
