"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, LockKeyhole, Mail, LogIn } from "lucide-react";

/* Brand icons (lucide has no brand logos) */
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
);

const FacebookIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="12" fill="#1877F2" />
    <path
      fill="#fff"
      d="M16.7 15.5l.5-3.5h-3.3V9.8c0-1 .5-1.9 2-1.9h1.5V4.9s-1.4-.2-2.7-.2c-2.7 0-4.5 1.7-4.5 4.7V12H7.2v3.5h3V24h3.7v-8.5h2.8z"
    />
  </svg>
);

const AppleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="#111">
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
);

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
        redirectTo: "/dashboard",
      });

      if (result?.error) {
        setError("Invalid email or password.");
        return;
      }

      window.location.href = result?.url || "/dashboard";
    } catch (err) {
      setError("Unable to login. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  /* Social buttons: requires the provider to be configured in NextAuth */
  function handleSocial(provider) {
    signIn(provider, { callbackUrl: "/dashboard" });
  }

  const fieldClass =
    "w-full h-11 pl-10 pr-4 rounded-xl bg-slate-900/[0.05] text-sm text-slate-900 placeholder:text-slate-400 outline-none border border-transparent transition focus:bg-white/80 focus:border-sky-300 focus:ring-4 focus:ring-sky-200/50";

  const socialClass =
    "h-10 rounded-xl bg-white/80 border border-white shadow-[0_2px_8px_rgba(15,23,42,0.06)] flex items-center justify-center transition hover:bg-white hover:shadow-[0_4px_12px_rgba(15,23,42,0.1)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200/70";

  return (
    <main className="relative min-h-screen flex items-center font-sans justify-center px-4 py-12 overflow-hidden bg-gradient-to-b from-sky-300 via-sky-200 to-sky-100">
      {/* ---------- SKY BACKGROUND ---------- */}
      {/* Tip: for real clouds, replace this block with a bg image:
          style={{ backgroundImage: "url(/clouds.jpg)", backgroundSize: "cover" }} */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {/* concentric arcs behind the card */}
        <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[1100px] h-[1100px] rounded-full border border-white/50" />
        <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[860px] h-[860px] rounded-full border border-white/40" />
        <div className="absolute left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 w-[640px] h-[640px] rounded-full border border-white/30" />

        {/* soft clouds */}
        <div className="absolute -left-32 top-[38%] w-[520px] h-[260px] rounded-full bg-white/80 blur-3xl" />
        <div className="absolute -right-32 top-[44%] w-[560px] h-[280px] rounded-full bg-white/80 blur-3xl" />
        <div className="absolute left-[8%] bottom-[-80px] w-[640px] h-[300px] rounded-full bg-white blur-3xl" />
        <div className="absolute right-[6%] bottom-[-100px] w-[700px] h-[320px] rounded-full bg-white blur-3xl" />
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[-140px] w-[900px] h-[300px] rounded-full bg-white/90 blur-3xl" />
      </div>

      {/* ---------- CARD ---------- */}
      <section className="relative z-10 w-full max-w-[400px] rounded-[28px] border border-white/80 bg-gradient-to-b from-cyan-100/90 via-white/80 to-white/90 backdrop-blur-xl px-6 pt-7 pb-6 shadow-[0_20px_60px_rgba(56,120,180,0.25),inset_0_1px_0_rgba(255,255,255,0.9)]">
        {/* icon tile */}
        <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-b from-white to-slate-100 border border-white shadow-[0_6px_16px_rgba(15,23,42,0.12)] flex items-center justify-center text-slate-800">
          <LogIn size={20} />
        </div>

        <div className="text-center mt-5">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Sign in with email
          </h1>
          <p className="text-[13px] leading-5 text-slate-500 mt-2 px-2">
            Track attendance, working hours and leaves for your whole team.
          </p>
        </div>

        <form onSubmit={handleLogin} className="mt-6 space-y-3">
          {/* email */}
          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="email"
              required
              autoComplete="username"
              aria-label="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className={fieldClass}
            />
          </div>

          {/* password */}
          <div className="relative">
            <LockKeyhole
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className={`${fieldClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:text-slate-900"
            >
              {showPassword ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
          </div>

          <div className="flex justify-end">
            <a
              href="/forgot-password"
              className="text-xs text-slate-800 hover:underline"
            >
              Forgot password?
            </a>
          </div>

          {error && (
            <div
              role="alert"
              className="bg-red-50/90 border border-red-100 text-red-600 text-xs px-3 py-2.5 rounded-xl"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl text-sm font-medium text-white bg-gradient-to-b from-slate-700 to-slate-950 shadow-[0_6px_16px_rgba(15,23,42,0.35),inset_0_1px_0_rgba(255,255,255,0.15)] transition hover:from-slate-600 hover:to-slate-900 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-400/40"
          >
            {loading ? "Signing in..." : "Get Started"}
          </button>
        </form>

        {/* divider */}
        <div className="flex items-center gap-3 mt-5">
          <span className="flex-1 border-t border-dotted border-slate-300" />
          <span className="text-[11px] text-slate-500">Or sign in with</span>
          <span className="flex-1 border-t border-dotted border-slate-300" />
        </div>

        {/* social */}
        <div className="grid grid-cols-3 gap-2.5 mt-4">
          <button
            type="button"
            onClick={() => handleSocial("google")}
            aria-label="Sign in with Google"
            className={socialClass}
          >
            <GoogleIcon />
          </button>
          <button
            type="button"
            onClick={() => handleSocial("facebook")}
            aria-label="Sign in with Facebook"
            className={socialClass}
          >
            <FacebookIcon />
          </button>
          <button
            type="button"
            onClick={() => handleSocial("apple")}
            aria-label="Sign in with Apple"
            className={socialClass}
          >
            <AppleIcon />
          </button>
        </div>
      </section>
    </main>
  );
} 