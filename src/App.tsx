import { GoogleButton, useAuth } from "./auth";

export default function App() {
  const { user, ready, setUser, signOut } = useAuth();

  if (!ready) return <main className="min-h-screen bg-[#222222]" />;

  if (!user)
    return (
      <main className="grid min-h-screen place-items-center bg-[#222222] px-6 text-[#DBDAD7]">
        <div className="w-full max-w-sm text-center">
          <h1><img src="/brand/logo.png" alt="Earcut" className="mx-auto h-24 w-auto" /></h1>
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
    <main className="min-h-screen bg-[#222222] text-[#DBDAD7]">
      <header className="flex items-center justify-between px-6 py-5">
        <span className="flex items-center gap-3"><img src="/brand/logo.png" alt="Earcut" className="h-11 w-auto" /><span className="text-sm font-medium text-neutral-400">Studio</span></span>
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
