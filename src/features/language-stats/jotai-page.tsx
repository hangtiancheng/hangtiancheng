import { atom, useAtom } from "jotai";
import StatsPage from "./dashboard";
import { initialFilters, initialSession, type StatsState } from "./stats-store";

const filtersAtom = atom(initialFilters);
const sessionAtom = atom(initialSession);

export default function JotaiPage({ user }: { user: string }) {
  const [filters, setFilters] = useAtom(filtersAtom);
  const [session, setSession] = useAtom(sessionAtom);
  const state: StatsState = {
    filters,
    session,
    setFilter(key, checked) {
      setFilters((previous) => ({ ...previous, [key]: checked }));
    },
    setCredential(token) {
      setSession(({ revision }) => ({ token, revision: revision + 1 }));
    },
  };
  return <StatsPage user={user} state={state} />;
}
