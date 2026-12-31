import { PieChart, Pie, ResponsiveContainer, Tooltip } from "recharts";
import { fmtBytes } from "./format";
export default function LanguagePie({
  visible,
}: {
  visible: { name: string; fill: string; bytes: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={visible}
          nameKey="name"
          dataKey="bytes"
          innerRadius="63%"
          outerRadius="91%"
          stroke="none"
          paddingAngle={1}
          isAnimationActive={false}
        />
        <Tooltip
          content={({ active, payload }) => {
            const slice = payload?.[0];
            return active && slice ? (
              <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground shadow-md">
                {slice.name} · {fmtBytes(Number(slice.value))}
              </div>
            ) : null;
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
