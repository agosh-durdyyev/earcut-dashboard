import { GoogleButton, useAuth } from "./auth";

export default function App() {
  const { user, ready, setUser, signOut } = useAuth();

  if (!ready) return <main className="min-h-screen bg-neutral-950" />;

  if (!user)
    return (
      <main className="grid min-h-screen place-items-center bg-neutral-950 px-6 text-neutral-100">
        <div className="w-full max-w-sm text-center">
          <h1 className="text-5xl font-extrabold tracking-tight">Earcut<span className="text-orange-500">.</span></h1>
          <p className="mt-3 text-neutral-400">One MP3 in. A week of UGC videos out.</p>
          <div className="mt-10 rounded-3xl border border-white/10 bg-white/[0.03] p-8">
            <p className="mb-6 font-semibold">Sign in to the studio</p>
            <GoogleButton onUser={setUser} />
            <p className="mt-6 text-xs text-neutral-500">We only use your name, email and profile picture.</p>
          </div>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="flex items-center justify-between px-6 py-5">
        <span className="text-2xl font-extrabold tracking-tight">Earcut<span className="text-orange-500">.</span> <span className="text-sm font-medium text-neutral-500">Studio</span></span>
        <div className="flex items-center gap-3">
          {user.picture && <img src={user.picture} alt="" className="h-8 w-8 rounded-full" referrerPolicy="no-referrer" />}
          <span className="hidden text-sm text-neutral-300 sm:inline">{user.name ?? user.email}</span>
          <button onClick={signOut} className="rounded-full border border-white/15 px-3 py-1.5 text-sm hover:bg-white/10">Sign out</button>
        </div>
      </header>
      <section className="grid place-items-center px-6 py-32 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight">Welcome, {user.name?.split(" ")[0] ?? "there"}.</h1>
        <p className="mt-3 text-neutral-400">The studio is being built — drop a song here soon.</p>
      </section>
    </main>
  );
}
