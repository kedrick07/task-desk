import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "http://localhost:5173",
  "https://task-desk.s-kedrick07.workers.dev",
]);

function responseHeaders(origin: string | null) {
  const headers = new Headers({
    "Content-Type": "application/json",
    Vary: "Origin",
  });

  if (origin && allowedOrigins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  }

  return headers;
}

function jsonResponse(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders(origin),
  });
}

Deno.serve(async (request) => {
  const origin = request.headers.get("Origin");

  if (request.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return jsonResponse({ error: "Origin not allowed." }, 403, origin);
    }

    return new Response("ok", {
      headers: responseHeaders(origin),
    });
  }

  if (origin && !allowedOrigins.has(origin)) {
    return jsonResponse({ error: "Origin not allowed." }, 403, origin);
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, origin);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Authentication required." }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    console.error("Task function is missing required Supabase environment variables.");
    return jsonResponse({ error: "Unable to create task." }, 500, origin);
  }

  const authClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: authorization } },
  });
  let userId: string;
  try {
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ error: "Authentication required." }, 401, origin);
    }
    userId = user.id;
  } catch (error) {
    console.error(
      "Task function could not verify the user:",
      error instanceof Error ? error.message : "Unknown authentication error",
    );
    return jsonResponse({ error: "Unable to verify authentication." }, 500, origin);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400, origin);
  }

  if (
    !payload
    || typeof payload !== "object"
    || Array.isArray(payload)
    || !("action" in payload)
    || payload.action !== "create"
    || !("title" in payload)
    || typeof payload.title !== "string"
  ) {
    return jsonResponse({ error: "Invalid request." }, 400, origin);
  }

  const title = payload.title.trim();
  if (title.length < 1 || title.length > 100) {
    return jsonResponse(
      { error: "Title must be between 1 and 100 characters." },
      400,
      origin,
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
  try {
    const { data: task, error: insertError } = await adminClient
      .from("tasks")
      .insert({ user_id: userId, title })
      .select("id, title, completed, created_at")
      .single();

    if (insertError) {
      console.error("Task creation failed:", insertError.message);
      return jsonResponse({ error: "Unable to create task." }, 500, origin);
    }

    return jsonResponse(task, 201, origin);
  } catch (error) {
    console.error(
      "Task creation failed:",
      error instanceof Error ? error.message : "Unknown database error",
    );
    return jsonResponse({ error: "Unable to create task." }, 500, origin);
  }
});
