import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/use-toast";

const AUTO_LOCATION_TIMEOUT_MS = 800;
const MANUAL_LOCATION_TIMEOUT_MS = 6000;
const GEOCODE_TIMEOUT_MS = 2500;
const LOCATION_CACHE_AGE_MS = 60 * 60 * 1000;

/** Optional place for a catch. Always blurred to about 1 km before it's kept. */
export function useCatchLocation(selectedFile: File | null) {
  const { toast } = useToast();
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationName, setLocationName] = useState<string>("");
  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [citySearchLoading, setCitySearchLoading] = useState(false);
  const [locationOptIn, setLocationOptIn] = useState<boolean>(() => typeof window !== "undefined" && localStorage.getItem("spider_location_optin") !== "false");

  const fetchWithTimeout = async (url: string, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { headers: { Accept: "application/json" }, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  };

  const reverseGeocode = async (lat: number, lng: number): Promise<string> => {
    try {
      const res = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
        GEOCODE_TIMEOUT_MS,
      );
      if (!res.ok) throw new Error("reverse geocode failed");
      const data = await res.json();
      const a = data.address || {};
      const parts = [
        a.city || a.town || a.village || a.hamlet || a.suburb || a.county,
        a.state || a.region,
        a.country,
      ].filter(Boolean);
      return parts.join(", ") || data.display_name || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    } catch {
      return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    }
  };

  const forwardGeocode = async (query: string): Promise<{ lat: number; lng: number; name: string } | null> => {
    try {
      const res = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=1&addressdetails=1`,
        GEOCODE_TIMEOUT_MS,
      );
      if (!res.ok) throw new Error("forward geocode failed");
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) return null;
      const place = data[0];
      const lat = parseFloat(place.lat);
      const lng = parseFloat(place.lon);
      const a = place.address || {};
      const parts = [
        a.city || a.town || a.village || a.hamlet || a.suburb || a.county,
        a.state || a.region,
        a.country,
      ].filter(Boolean);
      const name = parts.join(", ") || place.display_name || query;
      return { lat, lng, name };
    } catch {
      return null;
    }
  };

  const getFastPosition = (timeoutMs: number) =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      let settled = false;
      const failTimer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error("Location timed out. Type a city instead."));
      }, timeoutMs);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(failTimer);
          resolve(pos);
        },
        (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(failTimer);
          reject(err);
        },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: LOCATION_CACHE_AGE_MS },
      );
    });

  const applyDetectedLocation = async (pos: GeolocationPosition) => {
    const { latitude: rawLat, longitude: rawLng } = pos.coords;
    const { fuzzCoords } = await import("@/lib/fuzzLocation");
    const { lat, lng } = fuzzCoords(rawLat, rawLng, 1000);
    setLatitude(lat);
    setLongitude(lng);
    setLocationAccuracy(1000);
    setLocationOptIn(true);
    localStorage.setItem("spider_location_optin", "true");
    const fallback = `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    setLocationName(fallback);
    reverseGeocode(lat, lng).then((name) => {
      if (name && name !== fallback) setLocationName(name);
    }).catch(() => {});
  };

  const useMyLocation = async (opts?: { silent?: boolean }) => {
    if (!("geolocation" in navigator)) {
      if (!opts?.silent) {
        toast({
          title: "This device can't share a location",
          description: "Type a city instead.",
          variant: "destructive",
        });
      }
      return;
    }
    setLocationLoading(true);
    try {
      const pos = await getFastPosition(opts?.silent ? AUTO_LOCATION_TIMEOUT_MS : MANUAL_LOCATION_TIMEOUT_MS);
      await applyDetectedLocation(pos);
      if (!opts?.silent) toast({ title: "Location added" });
    } catch (err: any) {
      if (!opts?.silent) {
        toast({
          title: "We couldn't get your location",
          description: "Type a city instead.",
          variant: "destructive",
        });
      }
    } finally {
      setLocationLoading(false);
    }
  };

  const searchCity = async (query: string) => {
    const q = query.trim();
    if (!q) return;

    setLatitude(null);
    setLongitude(null);
    setLocationName(q);
    setLocationAccuracy(null);
    setLocationOptIn(true);
    localStorage.setItem("spider_location_optin", "true");
    setCitySearchLoading(true);
    try {
      const result = await forwardGeocode(q);
      if (result) {
        const { fuzzCoords } = await import("@/lib/fuzzLocation");
        const { lat, lng } = fuzzCoords(result.lat, result.lng, 1000);
        setLatitude(lat);
        setLongitude(lng);
        setLocationName(result.name);
        setLocationAccuracy(1000);
      }
    } finally {
      setCitySearchLoading(false);
    }
  };

  const clearLocation = () => {
    setLocationOptIn(false);
    localStorage.setItem("spider_location_optin", "false");
    setLatitude(null);
    setLongitude(null);
    setLocationName("");
    setLocationAccuracy(null);
  };

  // Auto-detect only when permission is already granted. Requesting permission
  // automatically on mobile can leave the upload flow feeling stuck.
  useEffect(() => {
    let cancelled = false;
    if (!locationOptIn || latitude !== null || locationLoading || !selectedFile || !("geolocation" in navigator)) {
      return () => {
        cancelled = true;
      };
    }

    const autoDetectIfAllowed = async () => {
      try {
        if (!("permissions" in navigator) || !navigator.permissions?.query) return;
        const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
        if (!cancelled && status.state === "granted") {
          useMyLocation({ silent: true });
        }
      } catch {
        // Ignore unsupported Permissions API / browser quirks; manual tagging remains available.
      }
    };

    autoDetectIfAllowed();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFile]);

  return { latitude, longitude, locationName, setLocationName, locationAccuracy, locationLoading, citySearchLoading, useMyLocation, searchCity, clearLocation };
}
