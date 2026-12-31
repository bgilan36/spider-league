import { useEffect, useState } from "react";
import { useNavigationType } from "react-router-dom";

const kept = new Map<string, unknown>();

/** Like useState, but what was chosen is still chosen when the player comes back to the page with the Back button. */
export function useKept<T>(name: string, first: T) {
  const back = useNavigationType() === "POP";
  const state = useState<T>(() => (back && kept.has(name) ? (kept.get(name) as T) : first));
  useEffect(() => { kept.set(name, state[0]); }, [name, state[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
