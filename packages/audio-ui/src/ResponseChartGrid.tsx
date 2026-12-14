import {
  dbToY,
  frequencyToX,
  RESPONSE_CHART_DB_GRID,
  RESPONSE_CHART_HZ_GRID,
  RESPONSE_CHART_PLOT_RADIUS,
  type ResponseChartFrame,
} from "./response-chart";

type ResponseChartGridProps = {
  frame: ResponseChartFrame;
};

export function ResponseChartGrid({ frame }: ResponseChartGridProps) {
  return (
    <>
      <rect
        x={frame.padding}
        y={frame.padding}
        width={frame.innerWidth}
        height={frame.innerHeight}
        rx={RESPONSE_CHART_PLOT_RADIUS}
        className="fill-slate-950/70"
      />

      {RESPONSE_CHART_DB_GRID.map(db => {
        const y = dbToY(frame, db);
        return (
          <g key={db}>
            <line
              x1={frame.padding}
              y1={y}
              x2={frame.padding + frame.innerWidth}
              y2={y}
              className="stroke-slate-700/60"
              strokeDasharray={db === 0 ? "0" : "3 4"}
              strokeWidth={db === 0 ? 1.2 : 1}
            />
            <text x={frame.padding + 4} y={y - 4} className="fill-slate-500 text-[10px]">
              {db} dB
            </text>
          </g>
        );
      })}

      {RESPONSE_CHART_HZ_GRID.map(hz => {
        if (hz >= frame.nyquist) return null;
        const x = frequencyToX(frame, hz);

        return (
          <g key={hz}>
            <line
              x1={x}
              y1={frame.padding}
              x2={x}
              y2={frame.padding + frame.innerHeight}
              className="stroke-slate-700/50"
              strokeWidth={1}
            />
            <text x={x + 4} y={frame.height - 4} className="fill-slate-500 text-[10px]">
              {hz >= 1000 ? `${hz / 1000}k` : hz}
            </text>
          </g>
        );
      })}
    </>
  );
}
