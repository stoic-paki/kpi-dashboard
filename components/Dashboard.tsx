"use client";
import UploadCsv from "@/components/UploadCsv";
import ImportHistory from "@/components/ImportHistory";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { logout } from "@/app/login/action";

type Stat = {
  store: string;
  date: string;
  sales: number;
  target: number;
  activations: number;
  upgrades: number;
  accessories: number;
  laborHours: number;
};

type Daily = {
  label: string;
  sales: number;
  target: number;
  activations: number;
  upgrades: number;
  accessories: number;
  attainment: number;
};

const ACCENTS = [
  { id: "emerald", color: "#10b981" },
  { id: "violet", color: "#8b5cf6" },
  { id: "blue", color: "#3b82f6" },
  { id: "amber", color: "#f59e0b" },
  { id: "rose", color: "#f43f5e" },
];
const RANGES = [7, 14, 30, 90];
const PALETTE = ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"];

const money = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
const compact = (n: number) =>
  n >= 1000 ? `$${(n / 1000).toFixed(1)}k` : `$${Math.round(n)}`;
const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
const sum = (rows: Stat[], pick: (s: Stat) => number) =>
  rows.reduce((a, s) => a + pick(s), 0);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);
const statusColor = (attainment: number) =>
  attainment >= 100
    ? "var(--good)"
    : attainment >= 80
      ? "var(--warn)"
      : "var(--bad)";

const axis = { fill: "var(--muted)", fontSize: 11 };
const tooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  color: "var(--text)",
  fontSize: 12,
};

function Kpi({
  label,
  value,
  delta,
  unit,
  data,
  dataKey,
  range,
}: {
  label: string;
  value: string;
  delta: number | null;
  unit: string;
  data: Daily[];
  dataKey: keyof Daily;
  range: number;
}) {
  const id = `spark-${String(dataKey)}`;

  const formatVal = (v: number) => {
    if (dataKey === "attainment") return `${v.toFixed(1)}%`;
    if (dataKey === "activations" || dataKey === "upgrades") {
      return v.toLocaleString();
    }
    return money(v);
  };

  const formatCompact = (v: number) => {
    if (dataKey === "attainment") return `${Math.round(v)}%`;
    if (dataKey === "activations" || dataKey === "upgrades") {
      return v.toLocaleString();
    }
    return compact(v);
  };

  const { minVal, maxVal } = useMemo(() => {
    if (!data.length) return { minVal: 0, maxVal: 0 };
    const vals = data.map((d) => Number(d[dataKey]) || 0);
    return { minVal: Math.min(...vals), maxVal: Math.max(...vals) };
  }, [data, dataKey]);

  return (
    <div className="card min-w-0">
      <p className="muted text-xs sm:text-sm">{label}</p>
      <p className="mt-1 truncate text-2xl font-semibold sm:text-3xl">{value}</p>
      <p className="mt-1 min-h-5 text-xs">
        {delta !== null && (
          <span className={delta >= 0 ? "chip-up" : "chip-down"}>
            {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}
            {unit} <span className="muted">vs prev {range}d</span>
          </span>
        )}
      </p>

      <div className="mt-2 h-12 w-full min-w-[120px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" hide />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(v) => [formatVal(Number(v)), label]}
              labelFormatter={(d) => String(d)}
            />
            <Area
              type="monotone"
              dataKey={dataKey as string}
              stroke="var(--accent)"
              strokeWidth={2}
              fill={`url(#${id})`}
              dot={false}
              activeDot={{ r: 3, fill: "var(--accent)", strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {data.length > 0 && (
        <div className="muted mt-1 flex items-center justify-between text-[11px]">
          <span>Low: {formatCompact(minVal)}</span>
          <span>High: {formatCompact(maxVal)}</span>
        </div>
      )}
    </div>
  );
}

export default function Dashboard({
  orgName,
  stats,
}: {
  orgName: string;
  stats: Stat[];
}) {
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [accent, setAccent] = useState("emerald");
  const [range, setRange] = useState(30);
  const [store, setStore] = useState("all");

  useEffect(() => {
    try {
      const m = localStorage.getItem("kpi-mode");
      const a = localStorage.getItem("kpi-accent");
      if (m === "light" || m === "dark") setMode(m);
      if (a && ACCENTS.some((x) => x.id === a)) setAccent(a);
    } catch { }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.documentElement.dataset.accent = accent;
    try {
      localStorage.setItem("kpi-mode", mode);
      localStorage.setItem("kpi-accent", accent);
    } catch { }
  }, [mode, accent]);

  const allDates = useMemo(
    () => Array.from(new Set(stats.map((s) => s.date))).sort(),
    [stats]
  );

  const storeNames = useMemo(
    () => Array.from(new Set(stats.map((s) => s.store))).sort(),
    [stats]
  );

  const scoped = useMemo(
    () => (store === "all" ? stats : stats.filter((s) => s.store === store)),
    [stats, store]
  );

  const view = useMemo(() => {
    const dates = allDates.slice(-range);
    const prevDates = allDates.slice(
      Math.max(0, allDates.length - range * 2),
      allDates.length - range
    );
    const inSet = new Set(dates);
    const prevSet = new Set(prevDates);
    const current = scoped.filter((s) => inSet.has(s.date));
    const previous =
      prevDates.length === dates.length
        ? scoped.filter((s) => prevSet.has(s.date))
        : [];

    const daily: Daily[] = dates.map((d) => {
      const day = current.filter((s) => s.date === d);
      const sales = sum(day, (s) => s.sales);
      const target = sum(day, (s) => s.target);
      return {
        label: fmtDate(d),
        sales,
        target,
        activations: sum(day, (s) => s.activations),
        upgrades: sum(day, (s) => s.upgrades),
        accessories: sum(day, (s) => s.accessories),
        attainment: target ? +((sales / target) * 100).toFixed(1) : 0,
      };
    });

    const names = Array.from(new Set(current.map((s) => s.store)));
    const stores = names
      .map((name) => {
        const r = current.filter((s) => s.store === name);
        const sales = sum(r, (s) => s.sales);
        const target = sum(r, (s) => s.target);
        const labor = sum(r, (s) => s.laborHours);
        return {
          name,
          sales,
          target,
          attainment: target ? (sales / target) * 100 : 0,
          activations: sum(r, (s) => s.activations),
          upgrades: sum(r, (s) => s.upgrades),
          accessories: sum(r, (s) => s.accessories),
          perHour: labor ? sales / labor : 0,
        };
      })
      .sort((a, b) => b.sales - a.sales);

    const totals = (rows: Stat[]) => {
      const sales = sum(rows, (s) => s.sales);
      const target = sum(rows, (s) => s.target);
      return {
        sales,
        target,
        attainment: target ? (sales / target) * 100 : 0,
        activations: sum(rows, (s) => s.activations),
        accessories: sum(rows, (s) => s.accessories),
      };
    };

    const hitDays = daily.filter((d) => d.target && d.sales >= d.target).length;
    const best = daily.length
      ? daily.reduce((b, d) => (d.sales > b.sales ? d : b), daily[0])
      : null;
    const worst = daily.length
      ? daily.reduce((w, d) => (d.sales < w.sales ? d : w), daily[0])
      : null;

    return {
      daily,
      stores,
      now: totals(current),
      prev: previous.length ? totals(previous) : null,
      goal: { hitDays, totalDays: daily.length, best, worst },
    };
  }, [scoped, allDates, range]);

  const { daily, stores, now, prev, goal } = view;
  const totalStoreSales = stores.reduce((a, s) => a + s.sales, 0);
  const remaining = Math.max(now.target - now.sales, 0);
  const goalColor = statusColor(now.attainment);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
      {/* Header and controls */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">{orgName}</h1>
          <p className="muted text-sm">
            {store === "all" ? "All stores overview" : `${store} store`}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
          {/* Store & Date filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="pill flex-1 sm:flex-none"
              style={{ background: "var(--card)", color: "var(--text)" }}
              value={store}
              onChange={(e) => setStore(e.target.value)}
            >
              <option value="all">All stores</option>
              {storeNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  className="pill"
                  data-active={range === r}
                  onClick={() => setRange(r)}
                >
                  {r}d
                </button>
              ))}
            </div>
          </div>

          {/* Theme, Upload & Logout */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  aria-label={`${a.id} theme`}
                  onClick={() => setAccent(a.id)}
                  className="h-5 w-5 rounded-full sm:h-6 sm:w-6"
                  style={{
                    background: a.color,
                    outline: accent === a.id ? "2px solid var(--text)" : "none",
                    outlineOffset: 2,
                  }}
                />
              ))}
            </div>
            <button
              className="pill"
              onClick={() => setMode(mode === "dark" ? "light" : "dark")}
            >
              {mode === "dark" ? "Light" : "Dark"}
            </button>
            <UploadCsv />
            <form action={logout}>
              <button className="pill" type="submit">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

      <ImportHistory />

      {/* Empty state for a brand new account */}
      {stats.length === 0 && (
        <section className="card text-center">
          <h2 className="text-lg font-semibold">No data yet</h2>
          <p className="muted mx-auto mt-1 max-w-md text-sm">
            Upload a CSV to fill your dashboard. Use the Template button above to see the
            format.
          </p>
        </section>
      )}

      <p className="muted text-xs">
        Loaded rows: {stats.length} |
        Unique dates: {allDates.length} |
        Selected range: {range} days |
        Showing: {daily.length} days |
        From: {allDates.slice(-range)[0] ?? "none"} |
        To: {allDates.at(-1) ?? "none"} |
        Sales: {money(now.sales)}
      </p>

      {/* KPI cards with interactive sparklines + Low/High range */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Total sales"
          value={money(now.sales)}
          delta={prev ? pct(now.sales, prev.sales) : null}
          unit="%"
          data={daily}
          dataKey="sales"
          range={range}
        />
        <Kpi
          label="Target attainment"
          value={`${now.attainment.toFixed(1)}%`}
          delta={prev ? now.attainment - prev.attainment : null}
          unit=" pts"
          data={daily}
          dataKey="attainment"
          range={range}
        />
        <Kpi
          label="Activations"
          value={now.activations.toLocaleString()}
          delta={prev ? pct(now.activations, prev.activations) : null}
          unit="%"
          data={daily}
          dataKey="activations"
          range={range}
        />
        <Kpi
          label="Accessory revenue"
          value={money(now.accessories)}
          delta={prev ? pct(now.accessories, prev.accessories) : null}
          unit="%"
          data={daily}
          dataKey="accessories"
          range={range}
        />
      </section>

      {/* Trend and share or goal */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card min-w-0 lg:col-span-2">
          <h2 className="mb-4 font-semibold">Daily sales vs target</h2>
          <div className="h-60 w-full min-w-0 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={daily}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={axis}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tick={axis}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tickFormatter={(v) => compact(Number(v))}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => money(Number(v))} />
                <Area
                  type="monotone"
                  dataKey="sales"
                  name="Sales"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  fill="url(#salesFill)"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="target"
                  name="Target"
                  stroke="var(--muted)"
                  strokeDasharray="6 4"
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {store === "all" ? (
          <div className="card min-w-0">
            <h2 className="mb-2 font-semibold">Sales share by store</h2>
            <div className="h-52 w-full min-w-[160px] sm:h-56">
              {totalStoreSales > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stores}
                      dataKey="sales"
                      nameKey="name"
                      innerRadius="55%"
                      outerRadius="85%"
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {stores.map((s, i) => (
                        <Cell key={s.name} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => money(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="muted flex h-full items-center justify-center text-sm">
                  No sales data
                </div>
              )}
            </div>
            <ul className="mt-3 space-y-2 text-sm">
              {stores.map((s, i) => (
                <li key={s.name} className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ background: PALETTE[i % PALETTE.length] }}
                    />
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="muted shrink-0">
                    {totalStoreSales ? ((s.sales / totalStoreSales) * 100).toFixed(1) : 0}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="card min-w-0">
            <h2 className="mb-1 font-semibold">Goal progress</h2>
            <p className="muted text-sm">
              {store}, last {range} days
            </p>
            <p className="mt-4 text-3xl font-semibold sm:text-4xl" style={{ color: goalColor }}>
              {now.attainment.toFixed(1)}%
            </p>
            <div className="mt-3 h-3 w-full rounded-full" style={{ background: "var(--grid)" }}>
              <div
                className="h-3 rounded-full"
                style={{ width: `${Math.min(now.attainment, 100)}%`, background: goalColor }}
              />
            </div>
            <p className="muted mt-2 text-sm">
              {money(now.sales)} of {money(now.target)}
            </p>
            <ul className="mt-5 space-y-3 text-sm">
              <li className="flex justify-between gap-2">
                <span className="muted">Remaining to goal</span>
                <span className="font-medium">
                  {remaining > 0 ? money(remaining) : "Goal reached"}
                </span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="muted">Days on target</span>
                <span className="font-medium">
                  {goal.hitDays} of {goal.totalDays}
                </span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="muted">Best day</span>
                <span className="text-right font-medium">
                  {goal.best ? `${goal.best.label}, ${money(goal.best.sales)}` : "None"}
                </span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="muted">Weakest day</span>
                <span className="text-right font-medium">
                  {goal.worst ? `${goal.worst.label}, ${money(goal.worst.sales)}` : "None"}
                </span>
              </li>
            </ul>
          </div>
        )}
      </section>

      {/* Store comparison and activations */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card min-w-0">
          <h2 className="mb-4 font-semibold">Sales vs target by store</h2>
          <div className="h-56 w-full min-w-0 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stores} barGap={6}>
                <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={axis} axisLine={false} tickLine={false} />
                <YAxis
                  tick={axis}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tickFormatter={(v) => compact(Number(v))}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={{ fill: "var(--grid)", opacity: 0.4 }}
                  formatter={(v) => money(Number(v))}
                />
                <Bar
                  dataKey="target"
                  name="Target"
                  fill="var(--muted)"
                  fillOpacity={0.35}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="sales"
                  name="Sales"
                  fill="var(--accent)"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card min-w-0">
          <h2 className="mb-4 font-semibold">Activations and upgrades per day</h2>
          <div className="h-56 w-full min-w-0 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={daily}>
                <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={axis}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis tick={axis} axisLine={false} tickLine={false} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="activations"
                  name="Activations"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="upgrades"
                  name="Upgrades"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Leaderboard */}
      <section className="card min-w-0">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-semibold">Store leaderboard</h2>
          <span className="muted text-xs sm:hidden">Swipe to view all →</span>
        </div>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="muted">
              <tr className="whitespace-nowrap">
                <th className="pb-3 pr-3">#</th>
                <th className="pb-3 pr-3">Store</th>
                <th className="pb-3 pr-3">Sales</th>
                <th className="pb-3 pr-3">Target attainment</th>
                <th className="pb-3 pr-3">Activations</th>
                <th className="pb-3 pr-3">Upgrades</th>
                <th className="pb-3 pr-3">Accessories</th>
                <th className="pb-3">Sales / labor hr</th>
              </tr>
            </thead>
            <tbody>
              {stores.map((s, i) => {
                const color = statusColor(s.attainment);
                return (
                  <tr
                    key={s.name}
                    className="whitespace-nowrap"
                    style={{ borderTop: "1px solid var(--border)" }}
                  >
                    <td className="py-3 pr-3">{i + 1}</td>
                    <td className="py-3 pr-3 font-medium">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                        style={{ background: PALETTE[i % PALETTE.length] }}
                      />
                      {s.name}
                    </td>
                    <td className="py-3 pr-3">{money(s.sales)}</td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-2 w-24 rounded-full sm:w-28"
                          style={{ background: "var(--grid)" }}
                        >
                          <div
                            className="h-2 rounded-full"
                            style={{
                              width: `${Math.min(s.attainment, 100)}%`,
                              background: color,
                            }}
                          />
                        </div>
                        <span style={{ color }}>{s.attainment.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-3 pr-3">{s.activations}</td>
                    <td className="py-3 pr-3">{s.upgrades}</td>
                    <td className="py-3 pr-3">{money(s.accessories)}</td>
                    <td className="py-3">{money(s.perHour)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}