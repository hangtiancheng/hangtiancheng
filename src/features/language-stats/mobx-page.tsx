import { makeAutoObservable } from "mobx";
import { observer } from "mobx-react-lite";
import StatsPage from "./dashboard";
import { initialFilters, initialSession, type StatsState } from "./stats-store";

class StatsStore implements StatsState {
  filters = { ...initialFilters };
  session = { ...initialSession };

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  setFilter(key: keyof typeof initialFilters, checked: boolean) {
    this.filters[key] = checked;
  }

  setCredential(value: string) {
    this.session.token = value;
    this.session.revision++;
  }
}

const store = new StatsStore();

export default observer(function MobxPage({ user }: { user: string }) {
  const { filters, session, setFilter, setCredential } = store;
  return (
    <StatsPage
      user={user}
      state={{
        filters: { ...filters },
        session: { ...session },
        setFilter,
        setCredential,
      }}
    />
  );
});
