import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getFamilyMe } from "@/lib/family.functions";

/** The signed-in person's role in their family (owner = titular, adult). */
export function useFamilyMe() {
  const fn = useServerFn(getFamilyMe);
  const q = useQuery({ queryKey: ["family-me"], queryFn: () => fn(), staleTime: 60_000, retry: false });
  return { ...q.data, isLoading: q.isLoading, isOwner: q.data?.role === "owner" };
}
