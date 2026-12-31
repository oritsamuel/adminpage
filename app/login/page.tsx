"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { normalizeName, readAccounts, sessionStorageKey, writeAccounts, type AdminAccount } from "../auth/accessControl";

type ApiRecord = Record<string, unknown>;

function readJwtClaims(token: string): ApiRecord {
  try {
    const encodedPayload = token.split(".")[1];
    if (!encodedPayload) return {};
    const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return claims && typeof claims === "object" && !Array.isArray(claims) ? claims as ApiRecord : {};
  } catch {
    return {};
  }
}

function isSuperAdminValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(isSuperAdminValue);
  if (typeof value !== "string") return false;
  return value.toLocaleLowerCase().replace(/[^a-z]/g, "") === "superadmin";
}

function isSuperAdmin(user: ApiRecord, data: ApiRecord, token: string): boolean {
  const claims = readJwtClaims(token);
  const roleKeys = [
    "role",
    "roles",
    "Role",
    "Roles",
    "http://schemas.microsoft.com/ws/2008/06/identity/claims/role",
  ];
  const superAdminKeys = ["isSuperAdmin", "IsSuperAdmin", "is_super_admin"];

  return [user, data, claims].some((source) =>
    roleKeys.some((key) => isSuperAdminValue(source[key]))
    || superAdminKeys.some((key) => source[key] === true || source[key] === "true"),
  );
}

function findAccessToken(value: unknown, depth = 0): string {
  if (depth > 6 || !value || typeof value !== "object") return "";
  if (Array.isArray(value)) {
    for (const item of value) {
      const token = findAccessToken(item, depth + 1);
      if (token) return token;
    }
    return "";
  }

  const record = value as ApiRecord;
  for (const [key, nestedValue] of Object.entries(record)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, "");
    if (["token", "accesstoken", "jwt", "bearertoken"].includes(normalizedKey)
      && typeof nestedValue === "string" && nestedValue.trim()) {
      return nestedValue.trim();
    }
  }

  for (const nestedValue of Object.values(record)) {
    const token = findAccessToken(nestedValue, depth + 1);
    if (token) return token;
  }
  return "";
}

export default function LoginPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const signIn = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, password }),
      });
      const result = await response.json() as {
        isSuccessful?: boolean;
        data?: unknown;
        errorMessages?: unknown;
        token?: unknown;
      };

      if (!response.ok || result.isSuccessful === false) {
        const apiError = Array.isArray(result.errorMessages)
          ? result.errorMessages.find((message): message is string => typeof message === "string")
          : undefined;
        setError(apiError || "That code or password is not valid.");
        setLoading(false);
        return;
      }

      const data = result.data && typeof result.data === "object" && !Array.isArray(result.data)
        ? result.data as Record<string, unknown>
        : {};
      const user = data.user && typeof data.user === "object" && !Array.isArray(data.user)
        ? data.user as Record<string, unknown>
        : data;
      const readString = (source: ApiRecord, keys: string[]) => {
        for (const key of keys) {
          if (typeof source[key] === "string" && source[key]) return source[key] as string;
        }
        return "";
      };
      const userId = readString(user, ["id", "userId", "Id", "UserId"]) || code.trim();
      const userName = readString(user, ["name", "fullName", "username", "code", "Name", "FullName", "Username", "Code"]) || code.trim();
      const firstName = readString(user, ["firstName", "FirstName"])
        || readString(data, ["firstName", "FirstName"])
        || userName.split(/\s+/)[0];
      const token = findAccessToken(result);
      if (!token) {
        localStorage.removeItem("token");
        setError("Hulubeje did not return an access token. Please try signing in again.");
        setLoading(false);
        return;
      }
      const superAdmin = isSuperAdmin(user, data, token);
      const accounts = readAccounts();
      let account = accounts.find((candidate) =>
        candidate.id === userId
        || normalizeName(candidate.name) === normalizeName(code)
        || normalizeName(candidate.name) === normalizeName(userName),
      );

      if (!account) {
        account = {
          id: userId,
          name: userName,
          password: "",
          role: superAdmin ? "Super Admin" : "Viewer",
          pages: [],
          mustChangePassword: false,
        } satisfies AdminAccount;
        writeAccounts([...accounts, account]);
      } else if (superAdmin && account.role !== "Super Admin") {
        account = { ...account, role: "Super Admin" };
        writeAccounts(accounts.map((candidate) => candidate.id === account?.id ? account : candidate));
      }

      localStorage.setItem(sessionStorageKey, JSON.stringify({ id: account.id, name: account.name, firstName }));
      if (token) localStorage.setItem("token", token);
      else localStorage.removeItem("token");
      router.push("/");
    } catch {
      setError("Unable to reach the login service. Please try again.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-white lg:grid lg:grid-cols-2">
      <section className="flex min-h-[38vh] items-center justify-center bg-[#951d43] px-8 py-12 text-white lg:min-h-screen lg:px-16">
        <div className="w-full max-w-md">
          {/* <div className="mx-auto mb-8 grid h-20 w-20 place-items-center rounded-3xl border border-white/20 bg-white/10 text-4xl lg:mx-0">▣</div> */}
          <img src="/HB light.png" className="mx-auto mb-8 grid h-20 w-50 place-items-center lg:mx-0"/>
          {/* <h1 className="font-serif text-5xl font-bold tracking-tight">Hulubeje</h1> */}
          <p className="mt-3 text-sm font-semibold tracking-[0.22em] text-white/70 uppercase">All in one management system</p>
          <div className="mt-12 space-y-5 text-sm text-white/90">
            {["Waiter Tip management", "QR-based payments", "Branch-level control"].map((item) => <p key={item} className="flex items-center gap-3"><span className="grid h-5 w-5 place-items-center rounded-full bg-white/20 text-xs">✓</span>{item}</p>)}
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-14 md:px-16">
        <form onSubmit={signIn} className="w-full max-w-md">
          <h2 className="font-serif text-3xl font-bold text-[#171614]">Welcome back</h2>
          <p className="mt-2 text-sm text-[#766d65]">Sign in to your Hulubeje account</p>
          <label htmlFor="code" className="mt-9 block text-sm font-semibold text-[#3f3b37]">Code</label>
          <input id="code" autoComplete="username" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter your code" className="mt-2 h-12 w-full rounded-xl border border-[#d8cec7] px-4 text-sm outline-none focus:border-[#951d43] focus:ring-2 focus:ring-[#f4d9d4]" />
          <label htmlFor="password" className="mt-5 block text-sm font-semibold text-[#3f3b37]">Password</label>
          <div className="relative mt-2">
            <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="h-12 w-full rounded-xl border border-[#d8cec7] px-4 pr-12 text-sm outline-none focus:border-[#951d43] focus:ring-2 focus:ring-[#f4d9d4]" />
            <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#8a8179]" aria-label="Toggle password visibility">{showPassword ? "Hide" : "Show"}</button>
          </div>
          {error && <p className="mt-3 text-sm text-[#b42318]" role="alert">{error}</p>}
          <button type="submit" disabled={loading || !code || !password} className="mt-7 h-12 w-full rounded-xl bg-[#951d43] text-sm font-semibold text-white transition-colors hover:bg-[#7d1838] disabled:cursor-not-allowed disabled:opacity-50">{loading ? "Signing in..." : "Sign In"}</button>
        </form>
      </section>
    </main>
  );
}
