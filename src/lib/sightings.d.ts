export interface Sighting {
  id: string; owner_id: string; owner_name: string | null; nickname: string; species: string; image_url: string; rarity: string; power_score: number;
  place: string | null; latitude: number; longitude: number; created_at: string;
}
export interface Spot { latitude: number; longitude: number; spiders: Sighting[]; top: Sighting }
export interface Place extends Spot { key: string; town: string; region: string }
export function kmBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number;
export function splitPlace(place: string | null | undefined): { town: string; region: string };
export function groupByPlace(sightings: Sighting[]): Place[];
export function nameFor(sightings: Sighting[]): string;
export function worldPixels(at: { latitude: number; longitude: number }, zoom: number): { x: number; y: number };
export function clusterAt(sightings: Sighting[], zoom: number, radius?: number): Spot[];
export function boundsOf(sightings: Sighting[]): [number, number, number, number] | null;
