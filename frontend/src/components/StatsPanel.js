"use client";
import { useEffect, useRef } from "react";

export default function StatsPanel({ stats }) {
  const chartRef = useRef(null);

  useEffect(() => {
    if (!stats?.loss_history?.length || !chartRef.current) return;
    const canvas = chartRef.current;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const W = rect.width;
    const H = rect.height;
    const data = stats.loss_history;

    ctx.clearRect(0, 0, W, H);

    // Subtle dark grid
    ctx.strokeStyle = "rgba(255,255,255,0.03)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = (H / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    if (data.length < 2) return;

    const max = Math.max(...data, 0.1);
    const min = Math.min(...data, 0);
    const range = max - min || 1;

    const points = data.map((v, i) => ({
      x: (i / (data.length - 1)) * W,
      y: H - ((v - min) / range) * H * 0.85 - H * 0.05,
    }));

    // Area fill
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "rgba(99, 102, 241, 0.25)"); // Indigo 500
    grad.addColorStop(1, "rgba(99, 102, 241, 0)");

    ctx.beginPath();
    ctx.moveTo(points[0].x, H);
    points.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(points[points.length - 1].x, H);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const cp1x = (points[i - 1].x + points[i].x) / 2;
      ctx.bezierCurveTo(cp1x, points[i - 1].y, cp1x, points[i].y, points[i].x, points[i].y);
    }
    ctx.strokeStyle = "#818cf8"; // Indigo 400
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pulse dot
    const last = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(last.x, last.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#c084fc"; // Purple 400
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [stats]);

  if (!stats) {
    return (
      <div className="p-6 text-center text-slate-500 text-[13px] animate-pulse">
        Initializing model parameters...
      </div>
    );
  }

  const lossLevel =
    !stats.recent_loss ? "gray"
      : stats.recent_loss > 3 ? "red"
      : stats.recent_loss > 1.5 ? "yellow"
      : "green";

  const levelStyles = {
    gray:   { text: "text-slate-400", bg: "bg-slate-800/50", border: "border-slate-700/50", dot: "bg-slate-500", label: "No data" },
    red:    { text: "text-rose-400",  bg: "bg-rose-900/20",  border: "border-rose-900/50",  dot: "bg-rose-500",  label: "High Error" },
    yellow: { text: "text-amber-400", bg: "bg-amber-900/20", border: "border-amber-900/50", dot: "bg-amber-500", label: "Learning" },
    green:  { text: "text-emerald-400",bg:"bg-emerald-900/20",border:"border-emerald-900/50",dot:"bg-emerald-500",label:"Converged"},
  };
  const ls = levelStyles[lossLevel];

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      <div className="grid grid-cols-2 gap-3">
        {/* Metric Cards */}
        {[
          { label: "Vocabulary", val: stats.vocab_size, color: "text-indigo-400" },
          { label: "Train Steps", val: stats.total_steps, color: "text-purple-400" },
          { label: "Last Loss", val: stats.recent_loss?.toFixed(3) ?? "—", color: "text-white" },
          { label: "Parameters", val: `${(stats.model_params / 1000).toFixed(1)}K`, color: "text-slate-300" }
        ].map(m => (
          <div key={m.label} className="bg-slate-800/40 p-3.5 rounded-xl border border-white/5 shadow-inner">
            <p className={`text-[20px] font-bold ${m.color} tracking-tight`}>{m.val}</p>
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mt-0.5">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Loss Badge */}
      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${ls.border} ${ls.bg} w-max`}>
        <span className={`w-2 h-2 rounded-full ${ls.dot} shadow-[0_0_8px_currentColor]`} />
        <span className={`text-[11px] font-bold uppercase tracking-wider ${ls.text}`}>{ls.label}</span>
      </div>

      {/* Chart */}
      <div className="bg-slate-800/40 border border-white/5 p-4 rounded-xl shadow-inner">
        <div className="flex justify-between items-center mb-3">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Loss / Last 20 Steps</p>
        </div>
        <canvas
          ref={chartRef}
          className="w-full h-[80px]"
          style={{ background: "rgba(15,23,42,0.5)", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.02)" }}
        />
        <div className="mt-3 pt-3 border-t border-white/5 flex justify-between items-center text-[11px] font-semibold">
          <span className="text-slate-500">Average (10 steps)</span>
          <span className="text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded-md">{stats.avg_loss}</span>
        </div>
      </div>
    </div>
  );
}
