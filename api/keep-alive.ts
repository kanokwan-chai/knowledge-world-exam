import { handleSchedule } from '@vercel/schedules';

export const POST = handleSchedule(async (metadata) => {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    console.error('[keep-alive] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
    return;
  }

  const base = supabaseUrl.replace(/\/+$/, '');
  const res = await fetch(`${base}/rest/v1/quizzes?select=id&limit=1`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
  });

  if (!res.ok) {
    console.error(`[keep-alive] Supabase ping failed with status ${res.status}`);
    throw new Error(`Supabase keep-alive failed: ${res.status}`);
  }

  const rows = await res.json();
  console.log(
    `[keep-alive] ${metadata.name} (${metadata.executionId}) pinged Supabase OK (${Array.isArray(rows) ? rows.length : 0} row)`
  );
});
