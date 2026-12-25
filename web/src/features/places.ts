// The SpaceX sites, their buildings and pads, and what is parked at each.
import { D, type Row } from '../lib/core';
export const siteAreas = (): Row[] => D.spacex_sites.areas;
export const areaPlaces = (id: string): Row[] => [...(D.spacex_sites.pads[id] || []).map((p: string) => ({ ...D.launch_sites.find((s: Row) => s.id === p), kind: 'launch', area: id, pad: true })), ...D.spacex_sites.places.filter((p: Row) => p.area === id)];
export const allPlaces = () => siteAreas().flatMap(a => areaPlaces(a.id));
export const parkedAt = (p: Row): Row[] => D.starship_fleet.vehicles.filter((v: Row) => v.location && p.match?.includes(v.location));
export const placeOf = (v: Row): Row | undefined => D.spacex_sites.places.find((p: Row) => p.match?.includes(v.location));
