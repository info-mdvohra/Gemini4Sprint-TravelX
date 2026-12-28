"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignIn, UserCircle } from "@phosphor-icons/react";
import { TopNav } from "@/components/layout/TopNav";
import { api, DemoUser } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [personas, setPersonas] = useState<DemoUser[]>([]);
  const [email, setEmail] = useState("aarav.sharma@infoservices.com");
  const [password, setPassword] = useState("Demo@1234");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getPersonas()
      .then((res) => setPersonas(res.personas))
      .catch(() => {});
  }, []);

  async function pickPersona(role: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.switchPersona(role);
      window.localStorage.setItem("tx_token", res.access_token);
      window.localStorage.setItem("tx_role", res.user.role);
      window.localStorage.setItem("tx_user", JSON.stringify(res.user));
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to switch persona");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      window.localStorage.setItem("tx_token", res.access_token);
      window.localStorage.setItem("tx_role", res.user.role);
      window.localStorage.setItem("tx_user", JSON.stringify(res.user));
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid credentials");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen pb-16">
      <TopNav />
      <main className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Demo Personas &amp; Authentication
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Switch instantaneously across all 6 Info Services corporate roles or sign in with password <code className="font-mono text-cyan-300">Demo@1234</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <section className="liquid-glass rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">1-Click Demo Persona Grid</h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {personas.map((p) => (
                <button
                  key={p.role}
                  type="button"
                  disabled={busy}
                  onClick={() => pickPersona(p.role)}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-cyan-400/40 hover:bg-white/10 disabled:opacity-50"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 font-mono text-xs font-bold text-indigo-100">
                    {p.avatar_initials}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">{p.full_name}</div>
                    <div className="font-mono text-[10px] text-cyan-300">
                      {p.role.replace("_", " ")} · {p.department_code}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="liquid-glass-elevated rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserCircle size={20} weight="duotone" className="text-cyan-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">Email &amp; Password Sign-In</h2>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label htmlFor="email" className="mb-1 block text-xs text-slate-300">
                  Corporate Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1 block text-xs text-slate-300">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
              >
                <SignIn size={16} aria-hidden="true" />
                Sign In to Mission Control
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
