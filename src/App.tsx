import { useAuth } from "./auth";
import SignIn from "./SignIn";
import Shell from "./Shell";
import { BrowserRouter } from "react-router";

export default function App() {
  const { user, ready, setUser, signOut } = useAuth();

  if (!ready) return <main className="min-h-screen bg-[#222222]" />;

  if (!user) return <SignIn onUser={setUser} />;

  return (
    <BrowserRouter>
      <Shell key={`${user.sub}:${user.role}`} user={user} onSignOut={signOut} onUser={setUser} />
    </BrowserRouter>
  );
}
