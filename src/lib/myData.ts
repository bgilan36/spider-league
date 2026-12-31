import { supabase } from "@/integrations/supabase/client";

/** Calls the server and turns its own explanation into the error, when it gives one. */
export async function myData<T = any>(action: string, extra: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke("my-data", { body: { action, ...extra } });
  if (error) {
    const said = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(said?.error ?? "That didn't work. Try again in a moment.");
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export function saveCopy(copy: unknown, name = "spider-league-my-data") {
  const url = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `${name}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
