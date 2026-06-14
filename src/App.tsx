import { useEffect, useMemo, useState } from "react";
import { createClient, type Session } from "@supabase/supabase-js";

const SUPABASE_URL =
  import.meta.env.VITE_DVERSE_SUPABASE_URL ||
  "https://gmwieijbrrztukqpfwkg.supabase.co";
const SUPABASE_KEY =
  import.meta.env.VITE_DVERSE_SUPABASE_KEY ||
  "sb_publishable_KX3MYtV84QJJdy9bPDuMEA_V99sLKSE";

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

type DverseApp = {
  id: string;
  name: string;
  url: string;
  description: string;
  accent: string;
  badge: string;
};

const apps: DverseApp[] = [
  {
    id: "dai",
    name: "D'Ai",
    url: "https://ai.dverse.fun/",
    description: "AI chats, uploads, generated media, and synced conversation history.",
    accent: "from-cyan-300 to-indigo-400",
    badge: "AI",
  },
  {
    id: "dtunes",
    name: "D'Tunes",
    url: "https://tunes.dverse.fun/",
    description: "Music history, liked songs, and playlists tied to your D'Verse Id.",
    accent: "from-emerald-300 to-lime-400",
    badge: "MU",
  },
  {
    id: "webboard",
    name: "WebBoard",
    url: "https://webboard.dverse.fun/",
    description: "Cloud whiteboards and local boards under the same account.",
    accent: "from-amber-300 to-rose-400",
    badge: "WB",
  },
  {
    id: "dquest",
    name: "D'Quest",
    url: "https://quest.dverse.fun/",
    description: "Quest progress and future game data ready for the shared profile.",
    accent: "from-violet-300 to-fuchsia-400",
    badge: "DQ",
  },
];

const localPinnedKey = "dverse:pinned-apps";

function userDisplayName(session: Session | null) {
  const meta = session?.user.user_metadata || {};
  return meta.full_name || meta.name || session?.user.email || "D'Verse user";
}

function userAvatar(session: Session | null) {
  const meta = session?.user.user_metadata || {};
  return meta.avatar_url || meta.picture || "";
}

function loadLocalPins() {
  try {
    return JSON.parse(localStorage.getItem(localPinnedKey) || "[]") as string[];
  } catch {
    return [];
  }
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [pinnedApps, setPinnedApps] = useState<string[]>(() => loadLocalPins());
  const [status, setStatus] = useState("Use one D'Verse Id across every app.");

  const displayName = userDisplayName(session);
  const avatar = userAvatar(session);
  const sortedApps = useMemo(() => {
    const pinned = new Set(pinnedApps);
    return [...apps].sort((a, b) => Number(pinned.has(b.id)) - Number(pinned.has(a.id)));
  }, [pinnedApps]);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setStatus(error.message);
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setStatus(nextSession ? "D'Verse cloud sync is active." : "Use one D'Verse Id across every app.");
    });

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      localStorage.setItem(localPinnedKey, JSON.stringify(pinnedApps));
    }
  }, [pinnedApps, session]);

  useEffect(() => {
    if (!session) return;
    let mounted = true;

    async function loadHomepageState() {
      const { data, error } = await supabase
        .from("homepage_state")
        .select("pinned_apps")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!mounted) return;

      if (error) {
        setStatus(error.message);
        return;
      }

      if (data?.pinned_apps?.length) {
        setPinnedApps(data.pinned_apps);
      } else {
        const localPins = loadLocalPins();
        if (localPins.length) {
          setPinnedApps(localPins);
          await supabase.from("homepage_state").upsert({
            user_id: session.user.id,
            pinned_apps: localPins,
            preferences: { migrated_from_local: true },
            updated_at: new Date().toISOString(),
          });
        }
      }
    }

    loadHomepageState();
    return () => {
      mounted = false;
    };
  }, [session]);

  async function savePinnedApps(nextPins: string[]) {
    setPinnedApps(nextPins);
    if (!session) return;

    const { error } = await supabase.from("homepage_state").upsert({
      user_id: session.user.id,
      pinned_apps: nextPins,
      updated_at: new Date().toISOString(),
    });

    if (error) setStatus(error.message);
    else setStatus("Portal preferences saved.");
  }

  async function togglePin(appId: string) {
    const nextPins = pinnedApps.includes(appId)
      ? pinnedApps.filter((id) => id !== appId)
      : [appId, ...pinnedApps];
    await savePinnedApps(nextPins);
  }

  async function signIn() {
    setStatus("Opening Google sign in...");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) setStatus(error.message);
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setStatus(error.message);
    else setPinnedApps(loadLocalPins());
  }

  return (
    <div className="min-h-screen overflow-hidden bg-[#09090d] text-white">
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_18%_18%,rgba(34,211,238,0.16),transparent_32%),radial-gradient(circle_at_82%_12%,rgba(244,114,182,0.15),transparent_30%),linear-gradient(135deg,rgba(255,255,255,0.04),transparent_35%)]" />

      <header className="relative z-10 flex items-center justify-between gap-4 px-5 py-4 md:px-10">
        <a className="flex items-center gap-3" href="https://dverse.fun/" aria-label="D'Verse home">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-xl font-black text-black">D'</span>
          <span>
            <span className="block text-lg font-black tracking-wide">D'Verse</span>
            <span className="block text-xs text-white/55">Shared Id Portal</span>
          </span>
        </a>

        <div className="flex items-center gap-3">
          {session ? (
            <div className="flex items-center gap-3 rounded-full border border-white/12 bg-white/8 py-1.5 pl-1.5 pr-2 shadow-2xl shadow-black/20 backdrop-blur-xl">
              {avatar ? (
                <img src={avatar} alt="" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <span className="grid h-9 w-9 place-items-center rounded-full bg-cyan-300 font-black text-black">
                  {displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden max-w-[170px] truncate text-sm font-semibold sm:block">{displayName}</span>
              <button
                className="rounded-full bg-white px-3 py-2 text-xs font-black text-black transition hover:bg-cyan-200"
                onClick={signOut}
                type="button"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              className="rounded-full bg-white px-4 py-2.5 text-sm font-black text-black transition hover:bg-cyan-200 disabled:opacity-60"
              disabled={loading}
              onClick={signIn}
              type="button"
            >
              {loading ? "Checking..." : "Sign in with Google"}
            </button>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 pb-16 pt-10 md:px-10 md:pt-18">
        <section className="grid gap-8 md:grid-cols-[1.05fr_0.95fr] md:items-end">
          <div>
            <p className="mb-4 text-sm font-black uppercase tracking-[0.24em] text-cyan-200">One account, every app</p>
            <h1 className="max-w-3xl text-5xl font-black leading-[0.94] md:text-7xl">
              Your D'Verse Id now travels with you.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-white/68 md:text-lg">
              Sign in once with Google or email-backed Supabase Auth, then use the same profile for D'Ai chats,
              WebBoard cloud boards, D'Tunes history and playlists, and future D'Quest progress.
            </p>
          </div>

          <aside className="rounded-[1.75rem] border border-white/12 bg-white/8 p-5 shadow-2xl shadow-black/30 backdrop-blur-xl">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-white/45">Account Status</p>
            <div className="mt-4 flex items-center gap-4">
              <span className={`h-3 w-3 rounded-full ${session ? "bg-emerald-300" : "bg-amber-300"}`} />
              <div>
                <p className="font-bold">{session ? "Signed in and syncing" : "Guest mode"}</p>
                <p className="mt-1 text-sm text-white/58">{status}</p>
              </div>
            </div>
            {session && (
              <dl className="mt-5 grid gap-3 text-sm">
                <div>
                  <dt className="text-white/42">Email</dt>
                  <dd className="truncate font-semibold">{session.user.email}</dd>
                </div>
                <div>
                  <dt className="text-white/42">D'Verse user id</dt>
                  <dd className="truncate font-mono text-xs text-cyan-100">{session.user.id}</dd>
                </div>
              </dl>
            )}
          </aside>
        </section>

        <section>
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-black">Apps</h2>
              <p className="mt-1 text-sm text-white/55">Pinned apps stay on top and sync to your homepage state.</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {sortedApps.map((app) => {
              const pinned = pinnedApps.includes(app.id);
              return (
                <article
                  className="group rounded-2xl border border-white/10 bg-white/[0.055] p-4 shadow-xl shadow-black/20 transition hover:-translate-y-1 hover:border-white/22 hover:bg-white/[0.08]"
                  key={app.id}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 gap-4">
                      <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${app.accent} font-black text-black`}>
                        {app.badge}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-xl font-black">{app.name}</h3>
                        <p className="mt-1 text-sm leading-6 text-white/58">{app.description}</p>
                      </div>
                    </div>
                    <button
                      aria-label={pinned ? `Unpin ${app.name}` : `Pin ${app.name}`}
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border text-lg transition ${
                        pinned
                          ? "border-amber-200 bg-amber-200 text-black"
                          : "border-white/12 bg-black/20 text-white/58 hover:text-white"
                      }`}
                      onClick={() => togglePin(app.id)}
                      type="button"
                    >
                      {pinned ? "★" : "☆"}
                    </button>
                  </div>
                  <a
                    className="mt-5 inline-flex rounded-full bg-white px-4 py-2 text-sm font-black text-black transition hover:bg-cyan-200"
                    href={app.url}
                  >
                    Open {app.name}
                  </a>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
