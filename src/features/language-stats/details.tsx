import { Charts } from "./charts";
import { Repositories } from "./repositories";
import type { Summary } from "./model";

export default function Details({ summary }: { summary: Summary }) {
  return (
    <>
      <Charts {...summary} />
      <Repositories repos={summary.repos} />
    </>
  );
}
