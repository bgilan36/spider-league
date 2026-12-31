/** Deleting a player, or giving them a copy of their data. Used by the `my-data` function for players and for the admin page. */
export class Refused extends Error {}

type File = { bucket: string; path: string };
const AT_ONCE = 100;

async function filesOf(db: any, userId: string): Promise<File[]> {
  const { data, error } = await db.rpc("player_files", { p_user: userId });
  if (error) throw error;
  return data ?? [];
}

async function removeFiles(db: any, files: File[]) {
  for (const bucket of new Set(files.map((f) => f.bucket))) {
    const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path);
    for (let i = 0; i < paths.length; i += AT_ONCE) {
      const { error } = await db.storage.from(bucket).remove(paths.slice(i, i + AT_ONCE));
      if (error) throw error;
    }
  }
}

/**
 * Photos first, then every record in one step. If the photos can't be removed the account is left alone,
 * so whoever asked can simply try again. Admin accounts are refused before anything is touched.
 */
export async function deletePlayer(db: any, userId: string, byAdmin: boolean) {
  const { data: role, error: roleError } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (roleError) throw roleError;
  if (role) throw new Refused("Admin accounts can't be deleted here.");
  const files = await filesOf(db, userId);
  await removeFiles(db, files);
  const { data, error } = await db.rpc("delete_player", { p_user: userId, p_by_admin: byAdmin, p_files: files.length });
  if (error) throw error;
  // Anything saved from another tab while this ran.
  try { await removeFiles(db, await filesOf(db, userId)); } catch (e) { console.error("Late files not removed:", e); }
  return { spiders: Number(data?.spiders ?? 0), files: files.length };
}

export async function copyOf(db: any, userId: string) {
  const { data, error } = await db.rpc("export_player", { p_user: userId });
  if (error) throw error;
  if (!data) throw new Refused("There's no account like that.");
  return data;
}
