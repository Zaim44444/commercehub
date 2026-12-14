"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

export type Trends = {
  previousUsers: number;
  previousProducts: number;
  days: { date: string; users: number; products: number }[];
};

const config = {
  users: { label: "New users", color: "#6366f1" },
  products: { label: "New products", color: "#0d9488" },
};

const formatDay = new Intl.DateTimeFormat("en-MY", {
  day: "numeric", month: "short", timeZone: "UTC",
});

export function RegistrationCharts({ trends }: { trends: Trends }) {
  const data = trends.days.map((day) => ({
    ...day,
    date: formatDay.format(new Date(day.date)),
  }));

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {(["users", "products"] as const).map((key) => {
        const count = data.reduce((sum, day) => sum + day[key], 0);
        const previous = key === "users" ? trends.previousUsers : trends.previousProducts;
        const change = previous ? (count - previous) / previous : null;
        const Plot = key === "users" ? LineChart : BarChart;

        return (
          <Card key={key} className="min-w-0">
            <CardHeader>
              <CardTitle>{config[key].label}</CardTitle>
              <p className="text-3xl font-semibold tabular-nums">{count.toLocaleString("en-MY")}</p>
              <CardDescription>
                {change !== null && (
                  <span className="mr-2 font-semibold text-foreground">
                    {change.toLocaleString("en-MY", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 })}
                  </span>
                )}
                Previous {data.length} days · {previous.toLocaleString("en-MY")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {count === 0 ? (
                <p className="grid h-52 place-items-center text-sm text-muted-foreground">No new {key} in this period.</p>
              ) : (
                <ChartContainer config={config} className="aspect-auto h-52 w-full">
                  <Plot data={data} accessibilityLayer margin={{ top: 10, right: 14 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={24} tickMargin={8} />
                    <YAxis width={34} allowDecimals={false} tickLine={false} axisLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    {key === "users" ? (
                      <Line dataKey="users" stroke="var(--color-users)" strokeWidth={2.5} dot={data.length === 7} />
                    ) : (
                      <Bar dataKey="products" fill="var(--color-products)" maxBarSize={34} radius={[4, 4, 0, 0]} />
                    )}
                  </Plot>
                </ChartContainer>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export function Distribution({ title, description, values }: {
  title: string;
  description: string;
  values: { name: string; value: number; fill: string }[];
}) {
  const total = values.reduce((sum, item) => sum + item.value, 0);

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-evenly gap-4">
        {total ? (
          <ChartContainer config={{}} className="aspect-square h-44">
            <PieChart accessibilityLayer>
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
              <Pie data={values} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="95%" strokeWidth={2} />
            </PieChart>
          </ChartContainer>
        ) : <p className="text-sm text-muted-foreground">No data yet.</p>}
        <ul className="min-w-40 space-y-3 text-sm">
          {values.map(({ name, value, fill }) => (
            <li key={name} className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: fill }} />
              {name}
              <strong className="ml-auto tabular-nums">{value.toLocaleString("en-MY")}</strong>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
