import { z } from "zod";

export const MAP_RADIUS_OPTIONS_KM = [5, 10, 25, 50] as const;

export type MapRadiusKm = (typeof MAP_RADIUS_OPTIONS_KM)[number];

export const DEFAULT_MAP_RADIUS_KM: MapRadiusKm = 10;

export const nearbyMapFilterSchema = z.object({
  radiusKm: z.number().min(1).max(100).default(DEFAULT_MAP_RADIUS_KM),
});

export type NearbyMapFilter = z.infer<typeof nearbyMapFilterSchema>;
