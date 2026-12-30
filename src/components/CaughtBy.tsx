import { Link } from "react-router-dom";
import { splitSpecies } from "@/lib/species.js";

/** "Woodlouse Hunter, caught by Larry", with the player's name going to their profile. */
export default function CaughtBy({ spider: s, className }: { spider: { species: string; is_wild?: boolean; owner_id: string | null; owner_name: string | null }; className?: string }) {
  return (
    <p className={className}>
      {s.is_wild ? "A wild challenger" : splitSpecies(s.species).common}
      {s.owner_name && <>, caught by {s.owner_id ? <Link to={`/collection/${s.owner_id}`} state={{ playerName: s.owner_name }} className="font-medium text-primary underline-offset-4 hover:underline">{s.owner_name}</Link> : s.owner_name}</>}
    </p>
  );
}
