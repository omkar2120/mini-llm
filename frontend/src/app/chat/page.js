"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import StatsPanel from "../../components/StatsPanel";
import FlowVisualizer from "../../components/FlowVisualizer";

const API = "http://localhost:8000";

function TypingIndicator() {
  return (
    <div className="flex items-end gap-3 px-4">
      <div className="w-10 h-10 rounded-2xl bg-gradient-brand shadow-[0_4px_15px_rgba(99,102,241,0.25)] flex items-center justify-center text-[20px] shrink-0 border border-white/10 text-white">
        🤖
      </div>
      <div className="glass-panel px-6 py-5 rounded-2xl rounded-bl-sm flex items-center gap-2 h-[52px] w-fit">
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </div>
    </div>
  );
}

function Message({ msg }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex items-end gap-4 animate-fade-in ${isUser ? "flex-row-reverse" : ""} px-2`}>
      {/* Avatar */}
      <div
        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-lg text-[18px] font-bold border border-white/10 ${
          isUser
            ? "bg-slate-800 text-slate-300 ring-1 ring-slate-700/50"
            : "bg-gradient-brand text-white shadow-[0_4px_15px_rgba(99,102,241,0.25)]"
        }`}
      >
        {isUser ? "U" : "🤖"}
      </div>

      {/* Bubble */}
      <div className={`flex flex-col gap-2 max-w-[85%] ${isUser ? "items-end" : "items-start"}`}>
        <div
          className={`px-6 py-[18px] text-[16px] leading-[1.65] shadow-xl relative overflow-hidden whitespace-pre-wrap ${
            isUser
              ? "rounded-[24px] rounded-br-md text-white"
              : "rounded-[24px] rounded-bl-md text-slate-200"
          }`}
          style={isUser ? {
            background: "linear-gradient(135deg, #4f46e5, #9333ea)",
            border: "1px solid rgba(255,255,255,0.15)"
          } : {
            background: "rgba(30, 41, 59, 0.7)",
            backdropFilter: "blur(24px)",
            border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "inset 0 1px 1px rgba(255,255,255,0.05), 0 8px 30px rgba(0,0,0,0.3)"
          }}
        >
          {msg.text}
        </div>

        {/* Model Meta */}
        {!isUser && msg.loss != null && (
          <div className="flex items-center gap-3 px-2 mt-1 animate-fade-in opacity-0" style={{ animationDelay: '0.4s' }}>
            <span className="text-[11px] px-2.5 py-1 rounded-md border border-indigo-500/20 bg-indigo-500/10 font-mono font-bold text-indigo-400">
              LOSS {msg.loss.toFixed(3)}
            </span>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">{msg.source}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [greeting, setGreeting] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState(null);
  const [flow, setFlow] = useState([]);
  const [sidebarTab, setSidebarTab] = useState("stats");
  const [temperature, setTemperature] = useState(0.8);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const u = sessionStorage.getItem("username");
    if (!u) { router.push("/"); return; }
    setUsername(u);
    const g = sessionStorage.getItem("greeting") || `Welcome back.`;
    setGreeting(g);
    setMessages([{ role: "bot", text: g }]);
    fetchStats();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API}/api/stats`);
      setStats(await res.json());
    } catch { }
  };

  const handleInput = (e) => {
    setInput(e.target.value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    if(inputRef.current) inputRef.current.style.height = 'auto';
    
    setMessages((prev) => [...prev, { role: "user", text }]);
    setLoading(true);
    setSidebarTab("flow");

    try {
      const res = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, username, temperature }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: data.response, loss: data.loss, source: data.source },
      ]);
      setFlow(data.flow || []);
      if (data.stats) setStats(data.stats);
    } catch {
      setMessages((prev) => [...prev, { role: "bot", text: "Loss of connection to backend." }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex h-screen w-full bg-[#030712] text-slate-200 overflow-hidden font-sans selection:bg-indigo-500/30">
      
      {/* ── System Dashboard Sidebar ON THE LEFT ── */}
      <aside className="w-[360px] shrink-0 m-4 mr-0 glass-card rounded-[24px] overflow-hidden flex flex-col shadow-[0_0_50px_rgba(0,0,0,0.5)] z-20 transition-all">
        
        {/* User Badge */}
        <div className="px-6 py-5 border-b border-white/5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400 font-extrabold tracking-tight shadow-inner text-[18px]">
            {username.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[16px] font-bold text-slate-200 truncate">{username}</p>
            <p className="text-[11px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">Active Session</p>
          </div>
          <button onClick={() => { sessionStorage.clear(); router.push("/"); }} className="p-2.5 rounded-xl bg-slate-800/50 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors border border-transparent hover:border-rose-500/30">
            ⏻
          </button>
        </div>

        {/* Hyperparameters */}
        <div className="px-6 py-5 border-b border-white/5">
          <div className="flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-[0.15em]">Neural Temp</label>
              <span className="text-[12px] font-mono font-bold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md border border-indigo-500/20">{temperature}</span>
            </div>
            <input
              type="range" min="0.1" max="1.5" step="0.1" value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full mt-1"
            />
          </div>
        </div>

        {/* Telemetry Tabs */}
        <div className="p-6 flex-1 flex flex-col min-h-0 bg-slate-900/20 relative">
          <div className="flex bg-slate-950/50 p-1.5 rounded-xl border border-white/5 shadow-inner mb-5 shrink-0">
            {["stats", "flow"].map((tab) => (
              <button
                key={tab} onClick={() => setSidebarTab(tab)}
                className={`flex-1 py-2 text-[12px] uppercase tracking-widest font-bold font-sans transition-all rounded-lg ${
                  sidebarTab === tab 
                    ? "bg-slate-800 text-white shadow-md border border-white/10" 
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {tab === "stats" ? "Metrics" : "Execution"}
              </button>
            ))}
          </div>
          
          <div className="flex-1 overflow-y-auto no-scrollbar -mx-2 px-2">
            {sidebarTab === "stats" ? <StatsPanel stats={stats} /> : <FlowVisualizer flow={flow} />}
          </div>
        </div>

        <div className="p-5 border-t border-white/5 bg-slate-900/40">
          <button
            onClick={async () => {
              try { await fetch(`${API}/api/clear`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username }) }); } catch {}
              setMessages([{ role: "bot", text: greeting }]);
              setFlow([]);
            }}
            className="w-full py-3 text-[12px] font-bold tracking-widest uppercase text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all border border-transparent hover:border-rose-500/30"
          >
            Purge Memory
          </button>
        </div>
      </aside>

      {/* ── Chat Canvas ── */}
      <main className="flex-1 flex flex-col min-w-0 relative h-full">
        <header className="px-8 py-6 flex items-center justify-between z-10 sticky top-0 bg-transparent flex-shrink-0">
          <div className="flex flex-col gap-1">
            <h1 className="text-[20px] font-extrabold tracking-tight text-white flex items-center gap-3">
              Neural Engine
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            </h1>
            <p className="text-[13px] font-medium text-slate-500">Live backpropagation active</p>
          </div>
        </header>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-6 sm:px-12 pb-[160px] pt-2 flex flex-col gap-8">
          <div className="max-w-4xl mx-auto w-full flex flex-col gap-8">
            {messages.map((msg, i) => <Message key={i} msg={msg} />)}
            {loading && <TypingIndicator />}
            <div className="h-6" ref={bottomRef} />
          </div>
        </div>

        {/* Premium Input Console */}
        <div className="absolute bottom-0 w-full bg-gradient-to-t from-[#020617] via-[#020617]/95 to-transparent pt-12 pb-8 px-8 shrink-0 z-10 pointer-events-none">
          <div className="max-w-4xl mx-auto pointer-events-auto">
            <form 
              onSubmit={sendMessage} 
              className="relative flex items-end gap-3 rounded-[24px] bg-slate-800/60 border border-slate-700/50 hover:border-slate-600 focus-within:border-indigo-500/60 p-2 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all"
            >
              <textarea
                ref={inputRef}
                className="flex-1 w-full min-h-[64px] max-h-[200px] py-[22px] px-6 bg-transparent text-[16px] resize-none outline-none leading-relaxed text-white placeholder:text-slate-500 focus:placeholder:text-slate-600 font-medium"
                placeholder="Submit input sequence..."
                rows={1}
                value={input}
                onChange={handleInput}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e); }
                }}
                disabled={loading}
                autoFocus
                style={{ overflowY: 'auto' }}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="h-[64px] px-8 rounded-[18px] bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-30 flex items-center justify-center gap-2 transition-all border border-white/10 shadow-[0_4px_20px_rgba(99,102,241,0.3)] hover:shadow-[0_8px_25px_rgba(99,102,241,0.5)] font-bold text-white tracking-widest text-[13px] uppercase shrink-0 transform active:scale-95"
              >
                {loading ? (
                  <span className="flex gap-1.5 items-center">
                    <span className="typing-dot !bg-white/80 !w-1.5 !h-1.5" />
                    <span className="typing-dot !bg-white/80 !w-1.5 !h-1.5" />
                    <span className="typing-dot !bg-white/80 !w-1.5 !h-1.5" />
                  </span>
                ) : (
                  <>
                    <span>Submit</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M12 4L12 20M12 4L6 10M12 4L18 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </>
                )}
              </button>
            </form>
            <p className="text-[12px] font-bold text-slate-600 uppercase tracking-[0.2em] text-center mt-5">
              Protected Session • Neural constraints applied
            </p>
          </div>
        </div>
      </main>
      
    </div>
  );
}
