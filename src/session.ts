export type Role = "artist" | "brand";
export type User = { sub: string; email: string; name?: string; picture?: string; role?: Role };

type SessionIO = {
  request(path: string, init?: RequestInit): Promise<Response>;
  saveToken(token: string): void;
};

export const isDemoUser = (user: User) => user.sub === "demo-artist" || user.sub === "demo-brand";
export const needsDemoSessionRepair = (user: User) => isDemoUser(user) && user.sub !== `demo-${user.role ?? "artist"}`;

async function read(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Couldn't switch Studio. Please try again.");
  return data;
}

// Demo roles are separate accounts. Real accounts keep their identity and have two Studio views.
export async function sessionForRole(user: User, role: Role, io: SessionIO): Promise<User> {
  const init = { headers: { "content-type": "application/json" }, body: JSON.stringify({ role }) };
  if (isDemoUser(user)) {
    const data = await read(await io.request("/auth/demo", { ...init, method: "POST" }));
    if (!data.token || data.user?.sub !== `demo-${role}` || data.user?.role !== role) {
      throw new Error("Couldn't open the selected demo Studio. Please try again.");
    }
    io.saveToken(data.token);
    return data.user;
  }
  await read(await io.request("/auth/role", { ...init, method: "PATCH" }));
  const data = await read(await io.request("/auth/me"));
  if (data.user?.sub !== user.sub || data.user?.role !== role) {
    throw new Error("Couldn't confirm the selected Studio. Please try again.");
  }
  return data.user;
}
