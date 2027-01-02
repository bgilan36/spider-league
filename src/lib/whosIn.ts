type Entry = { is_veteran: boolean };

/** How many are in the Cup, and how many of those were caught this week. Only for two or more. */
export function whosIn(field: Entry[]) {
  const older = field.filter((p) => p.is_veteran).length, fresh = field.length - older;
  return `${field.length} spiders are in${!older ? " so far" : !fresh ? ", all older ones" : `: ${fresh} caught this week and ${older} older`}.`;
}

/** Why older spiders are in a Cup nobody entered them for. */
export function standIns(field: Entry[], strength: string) {
  const older = field.filter((p) => p.is_veteran).length;
  if (!older) return "";
  return older === 1
    ? `The older one is standing in for a player with no catch this week, at ${strength} strength.`
    : `The older ones are standing in for players with no catch this week, at ${strength} strength.`;
}
