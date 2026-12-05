import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Fail early when Supabase configuration is incomplete.
if (!url) {
  throw new Error("Missing VITE_SUPABASE_URL; see .env.example.");
}
if (!key) {
  throw new Error("Missing VITE_SUPABASE_PUBLISHABLE_KEY; see .env.example.");
}

export const supabase = createClient(url, key);
