/** "Jorō Spider" becomes "joro-spider", so a species' address reads like its name. */
export function speciesSlug(commonName: string): string {
  return commonName.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const speciesPath = (commonName: string) => `/species/${speciesSlug(commonName)}`;
