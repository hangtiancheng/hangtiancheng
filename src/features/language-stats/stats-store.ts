export const initialFilters = { forks: true, archived: true };
export const initialSession = { token: "", revision: 0 };

export type StatsState = {
  filters: typeof initialFilters;
  session: typeof initialSession;
  setFilter: (key: keyof typeof initialFilters, checked: boolean) => void;
  setCredential: (value: string) => void;
};
