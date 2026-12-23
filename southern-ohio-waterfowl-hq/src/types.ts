export type LayerKey = "public" | "ramps" | "sightings" | "history";
export type Weather = {
  temperature?: number; windSpeed?: number; windDirection?: number;
  pressure?: number; humidity?: number; precipitation?: number; code?: number;
};
export type Sighting = {
  id: string; species: string; count: number; observed_at: string;
  latitude: number; longitude: number; notes?: string;
};
