declare global {
  interface Window {
    supabase?: {
      createClient: (url: string, key: string) => DverseSupabaseClient;
    };
    DVERSE_SUPABASE_URL?: string;
    DVERSE_SUPABASE_KEY?: string;
  }
}

type QueryBuilder = {
  select: (columns?: string) => QueryBuilder;
  insert: (value: unknown) => Promise<{ data: unknown; error: Error | null }>;
  upsert: (value: unknown) => Promise<{ data: unknown; error: Error | null }>;
  update: (value: unknown) => QueryBuilder;
  eq: (column: string, value: unknown) => QueryBuilder;
  single: () => Promise<{ data: unknown; error: Error | null }>;
  order: (column: string, options?: { ascending?: boolean }) => QueryBuilder;
};

type DverseSupabaseClient = {
  auth: {
    getSession: () => Promise<{ data: { session: DverseSession | null }; error: Error | null }>;
    signInWithOAuth: (options: { provider: 'google'; options?: { redirectTo?: string } }) => Promise<{ error: Error | null }>;
    signOut: () => Promise<{ error: Error | null }>;
  };
  from: (table: string) => QueryBuilder;
};

export type DverseSession = {
  user: {
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  };
};

const SUPABASE_URL = window.DVERSE_SUPABASE_URL || 'https://gmwieijbrrztukqpfwkg.supabase.co';
const SUPABASE_KEY = window.DVERSE_SUPABASE_KEY || 'sb_publishable_KX3MYtV84QJJdy9bPDuMEA_V99sLKSE';

export const dverseSupabase = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY) ?? null;

export async function getDverseSession() {
  if (!dverseSupabase) return null;
  const { data, error } = await dverseSupabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function signInWithDverseGoogle() {
  if (!dverseSupabase) throw new Error('D\'Verse Supabase client is not loaded.');
  const { error } = await dverseSupabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin }
  });
  if (error) throw error;
}

export async function signOutOfDverse() {
  if (!dverseSupabase) return;
  const { error } = await dverseSupabase.auth.signOut();
  if (error) throw error;
}

export async function upsertHomepageState(value: {
  pinned_apps?: string[];
  recent_items?: unknown[];
  preferences?: Record<string, unknown>;
}) {
  const session = await getDverseSession();
  if (!dverseSupabase || !session) return null;
  const { data, error } = await dverseSupabase
    .from('homepage_state')
    .upsert({ user_id: session.user.id, ...value });
  if (error) throw error;
  return data;
}

export async function loadHomepageState() {
  const session = await getDverseSession();
  if (!dverseSupabase || !session) return null;
  const { data, error } = await dverseSupabase
    .from('homepage_state')
    .select('*')
    .eq('user_id', session.user.id)
    .single();
  if (error) throw error;
  return data;
}