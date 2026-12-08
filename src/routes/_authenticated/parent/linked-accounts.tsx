import { createFileRoute, redirect } from "@tanstack/react-router";

// Old address: "Cuentas vinculadas" is now "Adultos de la familia".
export const Route = createFileRoute("/_authenticated/parent/linked-accounts")({
  beforeLoad: () => {
    throw redirect({ to: "/parent/family", statusCode: 301 });
  },
});
