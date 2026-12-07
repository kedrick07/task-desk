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
  ) {
    return jsonResponse({ error: "Invalid request." }, 400, origin);
  }

  const body = payload as Record<string, unknown>;

  if (body.action === "toggle" || body.action === "delete") {
    if (
      typeof body.taskId !== "string"
      || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.taskId)
      || (body.action === "toggle" && typeof body.completed !== "boolean")
    ) {
      return jsonResponse({ error: "Invalid request." }, 400, origin);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });

    if (body.action === "toggle") {
      try {
        const { data: task, error: updateError } = await adminClient
          .from("tasks")
          .update({ completed: body.completed })
          .eq("id", body.taskId)
          .eq("user_id", userId)
          .select("id, title, completed, created_at")
          .maybeSingle();

        if (updateError) {
          console.error("Task update failed:", updateError.message);
          return jsonResponse({ error: "Unable to update task." }, 500, origin);
        }
        if (!task) {
          return jsonResponse({ error: "Task not found." }, 404, origin);
        }

        return jsonResponse(task, 200, origin);
      } catch (error) {
        console.error(
          "Task update failed:",
          error instanceof Error ? error.message : "Unknown database error",
        );
        return jsonResponse({ error: "Unable to update task." }, 500, origin);
      }
    }

    try {
      const { data: deletedTask, error: deleteError } = await adminClient
        .from("tasks")
        .delete()
        .eq("id", body.taskId)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();

      if (deleteError) {
        console.error("Task deletion failed:", deleteError.message);
        return jsonResponse({ error: "Unable to delete task." }, 500, origin);
      }
      if (!deletedTask) {
        return jsonResponse({ error: "Task not found." }, 404, origin);
      }

      return jsonResponse({ success: true }, 200, origin);
    } catch (error) {
      console.error(
        "Task deletion failed:",
        error instanceof Error ? error.message : "Unknown database error",
      );
      return jsonResponse({ error: "Unable to delete task." }, 500, origin);
    }
  }

  if (
    body.action !== "create"
    || typeof body.title !== "string"
  ) {
    return jsonResponse({ error: "Invalid request." }, 400, origin);
  }

  const title = body.title.trim();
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
