"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import NeuralBackground from "../components/NeuralBackground";

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError("Please enter your name!"); return; }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("http://localhost:8000/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (data.error) { setError(data.error); setLoading(false); return; }
      sessionStorage.setItem("username", trimmed);
      sessionStorage.setItem("greeting", data.greeting);
      sessionStorage.setItem("is_new", data.is_new);
      router.push("/chat");
    } catch {
      setError("Cannot connect to backend server.");
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center overflow-hidden">
      
      {/* Rich interactive background */}
      <NeuralBackground />

      {/* Deep colored radial glows */}
      <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none opacity-60">
        <div className="absolute w-[800px] h-[800px] bg-indigo-600/20 rounded-full blur-[120px] mix-blend-screen transform -translate-x-1/4 -translate-y-1/4" />
        <div className="absolute w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[100px] mix-blend-screen transform translate-x-1/4 translate-y-1/4" />
      </div>

      <div className="relative z-10 w-full max-w-md px-6">
        <div 
          className="glass-card p-10 flex flex-col gap-8 opacity-0"
          style={{ animation: "fadeInUp 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) forwards" }}
        >
          {/* Header */}
          <div className="text-center flex flex-col gap-3">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-brand flex items-center justify-center text-3xl shadow-[0_0_30px_rgba(99,102,241,0.4)] border border-white/10 relative overflow-hidden">
              <div className="absolute inset-0 bg-white/20 blur-xl rounded-full transform -translate-y-1/2 scale-150 opacity-50"></div>
              <span className="relative z-10">🤖</span>
            </div>
            <div>
              <h1 className="text-[32px] font-extrabold tracking-tight gradient-text leading-tight">
                MiniLLM
              </h1>
              <p className="text-slate-400 text-[15px] mt-2 leading-relaxed px-4">
                Your personal AI brain. Trained live with <span className="text-indigo-400 font-semibold">PyTorch</span> and <span className="text-purple-400 font-semibold">LSTM Networks</span>.
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-5 mt-2">
            <div>
              <div className="flex justify-between items-baseline mb-2">
                <label className="text-[12px] font-bold text-slate-300 uppercase tracking-[0.15em]">
                  Identify Yourself
                </label>
              </div>
              <input
                type="text"
                className="input-premium w-full px-5 py-4 text-center text-lg font-semibold tracking-wide placeholder:font-normal"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => { setName(e.target.value); setError(""); }}
                maxLength={30}
                autoFocus
              />
              {error && (
                <p className="text-rose-400 text-[13px] mt-2.5 text-center font-medium">{error}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-premium w-full py-4.5 mt-2 text-[16px]"
            >
              {loading ? (
                <div className="flex justify-center items-center gap-1.5 h-6">
                  <span className="typing-dot !bg-white" />
                  <span className="typing-dot !bg-white" />
                  <span className="typing-dot !bg-white" />
                </div>
              ) : (
                "Initialize Session"
              )}
            </button>
          </form>

          {/* Tech stack pills purely for aesthetic */}
          <div className="pt-6 border-t border-white/5 flex flex-wrap justify-center gap-2">
            {["Deep Learning", "NLP Pipeline", "Online Training"].map((tag) => (
              <span key={tag} className="text-[11px] font-medium tracking-wide text-slate-400 bg-slate-800/50 px-3 py-1.5 rounded-full border border-slate-700/50">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
