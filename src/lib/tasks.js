import { supabase } from "./supabase";

export async function listTasks() {
  const { data, error } = await supabase
    .from("tasks")
    .select("id, title, completed, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function createTask(title) {
  const { data, error } = await supabase.functions.invoke("tasks", {
    body: { action: "create", title },
  });

  if (error) throw error;
  return data;
}
