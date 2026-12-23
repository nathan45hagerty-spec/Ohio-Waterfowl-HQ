interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  PHOTOS: R2Bucket;
  APP_NAME: string;
  ALLOWED_ORIGIN: string;
}
const ODNR_SERVICE = "https://gis-dev.ohiodnr.gov/arcgis/rest/services/OIT_Services/ODNR_ODNR_Lands_Public_nolakes/MapServer";
const json = (data: unknown, status = 200, extra: Record<string,string> = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra }
});
const cors = (response: Response, origin: string) => {
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-methods", "GET,POST,OPTIONS");
  headers.set("access-control-allow-headers", "Content-Type");
  return new Response(response.body, { status: response.status, headers });
};

async function loadArcGisLayer(layerId: number, fields: string): Promise<any> {
  const features: any[] = [];
  const pageSize = 500;
  for (let offset = 0; offset < 10000; offset += pageSize) {
    const params = new URLSearchParams({
      where: "1=1", outFields: fields, returnGeometry: "true",
      outSR: "4326", f: "geojson", resultOffset: String(offset),
      resultRecordCount: String(pageSize), orderByFields: "OBJECTID"
    });
    const response = await fetch(`${ODNR_SERVICE}/${layerId}/query?${params.toString()}`, {
      headers: { "accept": "application/geo+json,application/json" }
    });
    if (!response.ok) throw new Error(`ODNR GIS request failed (${response.status})`);
    const page = await response.json() as { features?: any[]; exceededTransferLimit?: boolean; error?: { message?: string } };
    if (page.error) throw new Error(page.error.message || "ODNR GIS returned an error");
    const rows = page.features || [];
    features.push(...rows);
    if (rows.length < pageSize) break;
  }
  return { type: "FeatureCollection", features };
}

function publicRampOnly(feature: any): boolean {
  const p = feature?.properties || {};
  const propType = String(p.PROP_TYPE || "").toLowerCase();
  const ptType = String(p.PT_TYPE || "").toLowerCase();
  const text = [p.NAME, p.FULL_NAME, p.COMMENTS, p.Public_Link].map(v => String(v || "")).join(" ").toLowerCase();
  // Strict inclusion: do not show generic watercraft offices/facilities as ramps.
  // Records must identify public access and also explicitly identify a boat/ramp/launch.
  const publicAccess = propType === "access" || /public access|public boat/i.test(text);
  const isRamp = /ramp|boat launch|launching ramp|boat access/i.test(text) || /^(boat|ramp|launch)$/i.test(ptType);
  return publicAccess && isRamp;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = env.ALLOWED_ORIGIN || "*";
    if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }), origin);
    try {
      if (url.pathname === "/api/health") return cors(json({ ok: true, app: env.APP_NAME }), origin);
      if (url.pathname === "/api/odnr/public-lands" && request.method === "GET") {
        const data = await loadArcGisLayer(8, "OBJECTID,ALT_NAME,Name_Label,SUM_CALC_ACRES,OWN_TYPE,PROP_TYPE,DIV_CODE,CNTY_FIPS,LANDS_NAME,SHOW");
        return cors(json({ ...data, source: `${ODNR_SERVICE}/8`, sourceName: "ODNR Division of Wildlife land layer", legalStatus: "Property boundaries only; not a hunting permission layer.", retrievedAt: new Date().toISOString() }, 200, { "cache-control": "public, max-age=1800" }), origin);
      }
      if (url.pathname === "/api/odnr/boat-ramps" && request.method === "GET") {
        const data = await loadArcGisLayer(4, "OBJECTID,NAME,FULL_NAME,PROP_TYPE,PT_TYPE,Public_Link,LAT,LONG,COMMENTS,MANAGING_AGENCY,SHOW");
        const ramps = { ...data, features: (data.features || []).filter(publicRampOnly) };
        return cors(json({ ...ramps, source: `${ODNR_SERVICE}/4`, sourceName: "ODNR Watercraft Facilities, strictly filtered for public boat-ramp records", filterNote: "Only records identified as public access AND explicitly identified as a boat ramp/launch are shown. Check the linked ODNR access map for completeness.", retrievedAt: new Date().toISOString() }, 200, { "cache-control": "public, max-age=1800" }), origin);
      }
      if (url.pathname === "/api/sightings" && request.method === "GET") {
        const rows = await env.DB.prepare(
          "SELECT id, species, count, observed_at, latitude, longitude, notes FROM sightings ORDER BY observed_at DESC LIMIT 250"
        ).all();
        return cors(json(rows.results), origin);
      }
      if (url.pathname === "/api/sightings" && request.method === "POST") {
        const body = await request.json() as Record<string, unknown>;
        const species = String(body.species ?? "").trim();
        const count = Number(body.count ?? 1);
        const latitude = Number(body.latitude);
        const longitude = Number(body.longitude);
        const observedAt = String(body.observed_at ?? new Date().toISOString());
        const notes = String(body.notes ?? "").slice(0, 1000);
        if (!species || species.length > 80 || !Number.isInteger(count) || count < 1 || count > 10000 ||
            !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
            !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
          return cors(json({ error: "Invalid sighting. Check species, count, and coordinates." }, 400), origin);
        }
        const id = crypto.randomUUID();
        await env.DB.prepare(
          "INSERT INTO sightings (id, species, count, observed_at, latitude, longitude, notes) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(id, species, count, observedAt, latitude, longitude, notes).run();
        return cors(json({ id, species, count, observed_at: observedAt, latitude, longitude, notes }, 201), origin);
      }
      if (url.pathname.startsWith("/api/photos/")) {
        const key = decodeURIComponent(url.pathname.slice("/api/photos/".length));
        if (!key || key.includes("..") || key.includes("/")) return cors(json({ error: "Invalid photo key." }, 400), origin);
        if (request.method === "GET") {
          const object = await env.PHOTOS.get(key);
          if (!object) return cors(json({ error: "Photo not found." }, 404), origin);
          return cors(new Response(object.body, { headers: { "content-type": object.httpMetadata?.contentType || "application/octet-stream" } }), origin);
        }
        if (request.method === "POST") {
          const contentType = request.headers.get("content-type") || "";
          if (!contentType.startsWith("image/")) return cors(json({ error: "Only image uploads are accepted." }, 415), origin);
          const bytes = await request.arrayBuffer();
          if (bytes.byteLength > 8 * 1024 * 1024) return cors(json({ error: "Image must be 8 MB or smaller." }, 413), origin);
          await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType } });
          return cors(json({ key }, 201), origin);
        }
      }
      if (url.pathname.startsWith("/api/")) return cors(json({ error: "Not found." }, 404), origin);
      return env.ASSETS.fetch(request);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected server error";
      return cors(json({ error: message }, 502), origin);
    }
  }
};
