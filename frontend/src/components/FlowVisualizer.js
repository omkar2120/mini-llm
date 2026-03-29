"use client";
import { useState } from "react";

export default function FlowVisualizer({ flow }) {
  const [expanded, setExpanded] = useState(true);

  if (!flow || flow.length === 0) {
    return (
      <div className="p-6 text-[13px] text-slate-500 text-center italic">
        Send a message to visualize the network graph tensor flow.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 animate-fade-in">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center justify-between text-[11px] font-bold text-slate-400 hover:text-slate-200 tracking-widest uppercase transition-colors px-1"
      >
        <span>⚡ Tensor Flow Execution</span>
        <span className="text-slate-500 bg-slate-800 w-5 h-5 rounded-md flex items-center justify-center border border-white/5">
          {expanded ? "−" : "+"}
        </span>
      </button>

      {expanded && (
        <div className="flex flex-col gap-3">
          {flow.map((step, i) => (
            <div
              key={i}
              style={{ animationDelay: `${i * 100}ms`, opacity: 0, animationFillMode: "forwards" }}
              className="animate-fade-in relative flex items-start gap-4 p-4 rounded-xl bg-slate-800/40 border border-white/5 shadow-lg group hover:bg-slate-800/60 transition-colors"
            >
              {i < flow.length - 1 && (
                <div className="absolute left-[34px] top-[48px] bottom-[-24px] w-[2px] bg-indigo-500/20 z-0" />
              )}
              
              <div className="relative z-10 w-[36px] h-[36px] bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.15)] rounded-full flex items-center justify-center text-[16px] shrink-0">
                {step.icon}
              </div>
              
              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-[13px] font-bold text-slate-200 mb-1">{step.step}</p>
                <p className="text-[12px] font-medium text-slate-400 leading-relaxed pr-6">{step.detail}</p>
              </div>

              <span className="absolute top-4 right-4 text-[9px] font-bold bg-slate-900 text-slate-500 px-1.5 py-0.5 rounded border border-white/5 uppercase tracking-wider">
                Step {i + 1}
              </span>
            </div>
          ))}
          <div className="text-center mt-2 text-[10px] font-bold text-slate-500 tracking-[0.2em] uppercase">
            End of Execution Graph
          </div>
        </div>
      )}
    </div>
  );
}
