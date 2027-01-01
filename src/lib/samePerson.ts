import type { User } from "@supabase/supabase-js";

/** Everything about an account except when it was last seen, which changes each time a login renews itself. */
const fixed = ({ updated_at: _u, last_sign_in_at: _l, ...rest }: User) => JSON.stringify({ ...rest, identities: rest.identities?.map(({ updated_at: _iu, last_sign_in_at: _il, ...i }) => i) });
export const samePerson = (a: User | null, b: User | null) => a === b || (!!a && !!b && a.id === b.id && fixed(a) === fixed(b));
