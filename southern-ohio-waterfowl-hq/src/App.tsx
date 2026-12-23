import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import maplibregl, { GeoJSONSource } from "maplibre-gl";
import { historicalMigration, ohioCenter, odnrSources } from "./data";
import type { LayerKey, Sighting, Weather } from "./types";

const API = import.meta.env.VITE_API_BASE_URL || "";
const fmt = (v?: number, digits = 0) => v == null || !Number.isFinite(v) ? "—" : v.toFixed(digits);
const compass = (deg?: number) => deg == null ? "—" : ["N","NE","E","SE","S","SW","W","NW"][Math.round(deg / 45) % 8];

function App() {
  const mapNode = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [active, setActive] = useState<"public"|"weather"|"migration">("public");
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({ public: true, ramps: true, sightings: true, history: false });
  const [weather, setWeather] = useState<Weather>({});
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [status, setStatus] = useState("Loading Ohio GIS layers…");
  const [showForm, setShowForm] = useState(false);
  const [species, setSpecies] = useState("Mallard");
  const [count, setCount] = useState(1);
  const [notes, setNotes] = useState("");
  const [coords, setCoords] = useState<[number,number]>([-82.8,40.2]);
  const [landCount, setLandCount] = useState<number | null>(null);
  const [rampCount, setRampCount] = useState<number | null>(null);
  const [dataWarning, setDataWarning] = useState("");
  const [satelliteReady, setSatelliteReady] = useState(false);
  const [satelliteOn, setSatelliteOn] = useState(false);
  const [mapMessage, setMapMessage] = useState("");

  const weatherUrl = useMemo(() => "https://api.open-meteo.com/v1/forecast?latitude=40.2&longitude=-82.8&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=America%2FNew_York", []);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(weatherUrl); if (!r.ok) throw new Error("Weather service unavailable");
        const d = await r.json(); const c = d.current;
        if (alive) setWeather({ temperature:c.temperature_2m, humidity:c.relative_humidity_2m, pressure:c.surface_pressure, windSpeed:c.wind_speed_10m, windDirection:c.wind_direction_10m, precipitation:c.precipitation, code:c.weather_code });
      } catch { if (alive) setMapMessage("Weather temporarily unavailable."); }
    };
    load(); const timer = window.setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [weatherUrl]);

  useEffect(() => {
    fetch(`${API}/api/sightings`).then(r => r.ok ? r.json() : []).then((d: Sighting[]) => setSightings(Array.isArray(d)?d:[])).catch(()=>{});
  }, []);

  useEffect(() => {
    if (!mapNode.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: mapNode.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: ohioCenter, zoom: 6.5,
      attributionControl: true
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl(), "top-right");
    map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), "top-right");

    map.on("load", async () => {
      map.addSource("odnr-land", { type:"geojson", data:{type:"FeatureCollection",features:[]} });
      map.addLayer({ id:"odnr-land-fill", type:"fill", source:"odnr-land", paint:{ "fill-color":"#e3bd39", "fill-opacity":0.22 }});
      map.addLayer({ id:"odnr-land-line", type:"line", source:"odnr-land", paint:{ "line-color":"#d8a91e", "line-width":1.6 }});
      map.addSource("public-ramps", { type:"geojson", data:{type:"FeatureCollection",features:[]} });
      map.addLayer({ id:"public-ramps-points", type:"circle", source:"public-ramps", paint:{ "circle-radius":6, "circle-color":"#2788df", "circle-stroke-color":"#fff","circle-stroke-width":1.5 }});
      map.addSource("sightings", { type:"geojson", data:{type:"FeatureCollection",features:[]} });
      map.addLayer({ id:"sighting-points", type:"circle", source:"sightings", paint:{ "circle-radius":6,"circle-color":"#9b70d6","circle-stroke-color":"#fff","circle-stroke-width":1.5 }});
      map.addSource("historical-routes", { type:"geojson", data:historicalMigration });
      map.addLayer({ id:"historical-route-lines", type:"line", source:"historical-routes", paint:{ "line-color":"#a36ad6","line-width":3,"line-dasharray":[2,1.5],"line-opacity":0.9 }});

      map.on("click", "odnr-land-fill", e => {
        const f = e.features?.[0]; if (!f) return;
        const p = f.properties || {};
        const name = String(p.ALT_NAME || p.Name_Label || "ODNR Division of Wildlife property");
        const acres = p.SUM_CALC_ACRES ? `${Math.round(Number(p.SUM_CALC_ACRES)).toLocaleString()} acres (GIS estimate)` : "Acreage not provided";
        const popup = document.createElement("div");
        const title = document.createElement("strong"); title.textContent = name;
        const detail = document.createElement("p"); detail.textContent = `${acres}. This is a property boundary, not proof that every part is open to waterfowl hunting. Check the current ODNR property map, posted signs, special regulations, and closures.`;
        const link = document.createElement("a"); link.href = odnrSources.huntingMap; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = "Open ODNR hunting map";
        popup.append(title, detail, link);
        new maplibregl.Popup().setLngLat(e.lngLat).setDOMContent(popup).addTo(map);
      });
      map.on("click", "public-ramps-points", e => {
        const f = e.features?.[0]; if (!f) return;
        const p = f.properties || {};
        const popup = document.createElement("div");
        const title = document.createElement("strong"); title.textContent = String(p.NAME || p.FULL_NAME || "ODNR public boat access");
        const detail = document.createElement("p"); detail.textContent = String(p.COMMENTS || "ODNR watercraft facility record filtered as public boat-ramp access. Verify operating status and restrictions before travel.");
        popup.append(title, detail);
        if (p.Public_Link) { const a=document.createElement("a"); a.href=String(p.Public_Link); a.target="_blank"; a.rel="noopener noreferrer"; a.textContent="ODNR property information"; popup.append(a); }
        new maplibregl.Popup().setLngLat(e.lngLat).setDOMContent(popup).addTo(map);
      });
      map.on("click", "historical-route-lines", e => {
        const p = e.features?.[0]?.properties || {};
        const popup = document.createElement("div");
        const title = document.createElement("strong"); title.textContent = String(p.title || "Historical research corridor");
        const detail = document.createElement("p"); detail.textContent = String(p.note || "Generalized from a historical transmitter study; not an exact GPS track or prediction.");
        popup.append(title, detail);
        new maplibregl.Popup().setLngLat(e.lngLat).setDOMContent(popup).addTo(map);
      });
      map.on("click", e => { setCoords([e.lngLat.lng,e.lngLat.lat]); });

      const landSource = map.getSource("odnr-land") as GeoJSONSource;
      const rampSource = map.getSource("public-ramps") as GeoJSONSource;
      const loadData = async () => {
        try {
          const [landResponse, rampResponse] = await Promise.all([
            fetch(`${API}/api/odnr/public-lands`), fetch(`${API}/api/odnr/boat-ramps`)
          ]);
          if (!landResponse.ok) throw new Error(`ODNR land layer request failed (${landResponse.status})`);
          const land = await landResponse.json();
          landSource.setData(land);
          setLandCount(land.features?.length ?? 0);
          if (rampResponse.ok) {
            const ramps = await rampResponse.json();
            rampSource.setData(ramps);
            setRampCount(ramps.features?.length ?? 0);
            if ((ramps.features?.length ?? 0) === 0) setDataWarning("ODNR's watercraft facilities service returned no records that passed the strict public-ramp filter. Use the official ODNR boat-access map to confirm additional public launches.");
          } else {
            setDataWarning("ODNR property boundaries loaded, but the public-ramp feed could not be loaded.");
          }
          setStatus("ODNR GIS data loaded · verify site-specific rules");
        } catch (error) {
          setStatus("ODNR GIS feed unavailable");
          setDataWarning(error instanceof Error ? error.message : "ODNR data could not be loaded.");
        }
      };
      void loadData();

      const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
      if (googleKey) {
        try {
          const sessionResponse = await fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(googleKey)}`, {
            method:"POST", headers:{"content-type":"application/json"},
            body:JSON.stringify({mapType:"satellite",language:"en-US",region:"US"})
          });
          if (!sessionResponse.ok) throw new Error("Google Maps session could not be created");
          const sessionData = await sessionResponse.json();
          const session = sessionData.session;
          const viewportResponse = await fetch(`https://tile.googleapis.com/v1/viewport?zoom=7&center=40.2,-82.8&session=${encodeURIComponent(session)}&key=${encodeURIComponent(googleKey)}`);
          const viewport = viewportResponse.ok ? await viewportResponse.json() : {};
          const attribution = `Google Maps${viewport.copyright ? ` · ${viewport.copyright}` : ""}`;
          map.addSource("google-satellite", {
            type:"raster",
            tiles:[`https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(session)}&key=${encodeURIComponent(googleKey)}`],
            tileSize:256, attribution
          });
          const firstBaseLayer = map.getStyle().layers?.find(layer => layer.type !== "background")?.id;
          map.addLayer({ id:"google-satellite-layer", type:"raster", source:"google-satellite", layout:{visibility:"none"} }, firstBaseLayer);
          setSatelliteReady(true);
        } catch {
          setMapMessage("Google satellite imagery could not be enabled. Check your Maps Tile API key, billing, and API restrictions.");
        }
      }
    });
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.isStyleLoaded()) return;
    const visibility = (id:string, show:boolean) => { if (map.getLayer(id)) map.setLayoutProperty(id,"visibility",show?"visible":"none"); };
    visibility("odnr-land-fill", layers.public);
    visibility("odnr-land-line", layers.public);
    visibility("public-ramps-points", layers.ramps);
    visibility("sighting-points", layers.sightings);
    visibility("historical-route-lines", layers.history || active === "migration");
  }, [layers, active]);

  useEffect(() => {
    const map = mapRef.current; if (!map?.getSource("sightings")) return;
    const source = map.getSource("sightings") as GeoJSONSource;
    source.setData({ type:"FeatureCollection", features:sightings.map(s=>({type:"Feature" as const,properties:{species:s.species,count:s.count},geometry:{type:"Point" as const,coordinates:[s.longitude,s.latitude]}})) });
  }, [sightings]);

  function toggleSatellite() {
    const map = mapRef.current;
    if (!map || !satelliteReady || !map.getLayer("google-satellite-layer")) return;
    const next = !satelliteOn;
    map.setLayoutProperty("google-satellite-layer","visibility",next?"visible":"none");
    const baseLayers = map.getStyle().layers || [];
    for (const layer of baseLayers) {
      if (["odnr-land-fill","odnr-land-line","public-ramps-points","sighting-points","historical-route-lines","google-satellite-layer"].includes(layer.id)) continue;
      if (layer.type !== "background") map.setLayoutProperty(layer.id,"visibility",next?"none":"visible");
    }
    setSatelliteOn(next);
  }

  async function addSighting(e: FormEvent) {
    e.preventDefault();
    const item = { species, count, observed_at:new Date().toISOString(), longitude:coords[0], latitude:coords[1], notes };
    try {
      const r = await fetch(`${API}/api/sightings`, { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(item) });
      if (!r.ok) throw new Error("API unavailable");
      const saved = await r.json(); setSightings(old=>[saved,...old]); setShowForm(false); setNotes("");
    } catch { alert("Could not save sighting. Deploy the Worker and apply the D1 migration first."); }
  }

  const wind = weather.windDirection;
  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">S<span>W</span></div><div><strong>SOUTHERN OHIO</strong><b>WATERFOWL HQ</b><small>OHIO • PUBLIC LANDS • WEATHER • MIGRATION</small></div></div>
      <div className="top-actions"><span className="live-dot"/> WEATHER AUTO-REFRESHES · 10 MIN <button className="outline" onClick={()=>setShowForm(true)}>＋ Log sighting</button></div>
    </header>
    <section className="hero"><div><p className="eyebrow">OHIO WATERFOWL FIELD GUIDE</p><h1>Know the water.<br/><em>Read the movement.</em></h1><p className="hero-copy">Statewide public-land boundaries, public boat access, live weather, and documented migration research.</p></div><div className="hero-weather"><div className="weather-label">CENTRAL OHIO · CURRENT CONDITIONS</div><div className="temp">{fmt(weather.temperature)}°<small>F</small></div><div className="weather-grid"><span>WIND <b>{fmt(weather.windSpeed)} mph {compass(wind)}</b></span><span>PRESSURE <b>{fmt(weather.pressure,1)} hPa</b></span><span>HUMIDITY <b>{fmt(weather.humidity)}%</b></span><span>PRECIP. <b>{fmt(weather.precipitation,1)} mm</b></span></div><small className="muted">Open-Meteo · Central Ohio reference point · refreshes every 10 minutes</small></div></section>
    <nav className="tabs">{(["public","weather","migration"] as const).map(t=><button key={t} className={active===t?"tab active":"tab"} onClick={()=>setActive(t)}>{t==="public"?"PUBLIC LAND & ACCESS":t==="weather"?"WEATHER & WIND":"MIGRATION & STUDIES"}</button>)}</nav>
    <section className="workspace"><aside className="sidebar"><div className="side-heading"><div><span className="eyebrow">FIELD MAP</span><h2>{active==="public"?"Public access":active==="weather"?"Weather conditions":"Migration research"}</h2></div><span className="state-pill">OHIO</span></div>
      {active==="public" && <><p className="side-copy">ODNR Division of Wildlife property outlines and public boat-ramp records. A boundary is not a blanket hunting authorization.</p><div className="layer-list">
        <Layer color="#e2b72f" title="ODNR Division of Wildlife properties" checked={layers.public} onChange={()=>setLayers(x=>({...x,public:!x.public}))}/>
        <Layer color="#2788df" title="Public boat ramps only" checked={layers.ramps} onChange={()=>setLayers(x=>({...x,ramps:!x.ramps}))}/>
        <Layer color="#9b70d6" title="Community sightings" checked={layers.sightings} onChange={()=>setLayers(x=>({...x,sightings:!x.sightings}))}/>
      </div><div className="data-counts"><span>Wildlife properties <b>{landCount === null ? "Loading…" : landCount.toLocaleString()}</b></span><span>Public ramp records <b>{rampCount === null ? "Loading…" : rampCount.toLocaleString()}</b></span></div><div className="notice"><b>Legal access verification</b><p>Yellow marks ODNR Division of Wildlife property boundaries only. It does not certify waterfowl hunting permission on every parcel, shoreline, impoundment, or access point. Check current property-specific rules, closures, controlled hunts, posted signs, and federal regulations.</p></div>{dataWarning && <div className="warning">{dataWarning}</div>}<div className="source-links"><a href={odnrSources.huntingMap} target="_blank" rel="noreferrer">ODNR Hunting Regulations Map ↗</a><a href={odnrSources.regulations} target="_blank" rel="noreferrer">2026–27 Hunting Regulations ↗</a><a href={odnrSources.boatAccessMap} target="_blank" rel="noreferrer">ODNR Where to Boat ↗</a></div></>}
      {active==="weather" && <><p className="side-copy">Current conditions at the central Ohio reference point. Conditions vary across the state; select a map location for a future location-specific forecast feature.</p><div className="stat-list"><Stat label="Wind direction" value={compass(wind)}/><Stat label="Wind speed" value={`${fmt(weather.windSpeed)} mph`}/><Stat label="Barometric pressure" value={`${fmt(weather.pressure,1)} hPa`}/><Stat label="Humidity" value={`${fmt(weather.humidity)}%`}/><Stat label="Temperature" value={`${fmt(weather.temperature)}°F`}/></div><div className="notice"><b>Waterfowl activity estimate</b><p>Not scored yet. A reliable estimate needs verified recent bird counts, survey history, water conditions, and weather trends. Weather alone is not enough to predict movement.</p></div></>}
      {active==="migration" && <><p className="side-copy">Historical mallard movement research is shown as generalized corridors. These are not exact tracks and are not predictions for this season.</p><Layer color="#a36ad6" title="2015 marked-mallard study corridors" checked={layers.history} onChange={()=>setLayers(x=>({...x,history:!x.history}))}/><div className="study-card"><b>Winous 2015 WPMC Annual Report</b><p>Satellite transmitters were deployed on mallards in northwest Ohio. The report describes movement from the Sandusky Bay area toward the Akron/Canton region, areas around Columbus, and southern Kentucky.</p><a href="https://winous.org/wp-content/uploads/2016/02/2015-WPMC-Annual-Report-PDF.pdf" target="_blank" rel="noreferrer">Read 2015 research report ↗</a></div><div className="study-card"><b>Winous 2016 WPMC Annual Report</b><p>Includes a map of selected marked-mallard migration routes recorded in December 2016.</p><a href="https://winous.org/wp-content/uploads/2017/02/2016-WPMC-Annual-Report.pdf" target="_blank" rel="noreferrer">Read 2016 research report ↗</a></div><div className="study-card"><b>2022 Ohio waterfowl banding summary</b><p>A joint Ohio Division of Wildlife / Ohio State / Winous summary reported that band recoveries for mallards and black ducks averaged about 20–30 days later in the year than in the 1970s and 1980s. The report also notes historical banding gaps that limit interpretation.</p><a href="https://winous.org/wp-content/uploads/2023/03/2022-WPMC-Annual-Report.pdf" target="_blank" rel="noreferrer">Read 2022 research report ↗</a></div><div className="notice"><b>ODNR long-term survey</b><p>Ohio's bi-weekly aerial waterfowl survey contains observations from 1985 to present. The dataset requires an ODNR data.ohio.gov account and access approval before direct integration.</p><a href="https://data.ohio.gov/wps/portal/gov/data/view/ohio-bi-weekly-waterfowl-survey" target="_blank" rel="noreferrer">View survey and request access ↗</a></div><div className="source-links"><a href="https://ohiodnr.gov/discover-and-learn/safety-conservation/wildlife-management/wildlife-population-studies/biweekly-waterfowl-survey" target="_blank" rel="noreferrer">ODNR survey method and sites ↗</a><a href="https://ohiodnr.gov/discover-and-learn/education-training/wild-ohio-harvest-community/hunting-resources-species" target="_blank" rel="noreferrer">ODNR waterfowl research resources ↗</a></div></>}
      <div className="map-legend"><span><i className="dot yellow"/> ODNR property</span><span><i className="dot blue"/> Public boat ramp</span><span><i className="dot purple"/> Historical study corridor</span></div>
    </aside><div className="map-wrap"><div ref={mapNode} className="map"/><div className="map-badge"><span className="live-dot"/> OHIO FIELD MAP <small>{status}</small></div><div className="map-controls"><button className="map-control" onClick={toggleSatellite} disabled={!satelliteReady}>{satelliteOn?"Street map":"Google satellite"}{!satelliteReady?" · key needed":""}</button></div><div className="map-hint">Click map to set a sighting location · GPS control locates you{mapMessage?` · ${mapMessage}`:""}</div><div className="google-attribution">{satelliteOn ? "Google Maps · ODNR GIS overlays" : "ODNR GIS · OpenFreeMap"}</div></div></section>
    <section className="data-footer"><b>Data and limitations</b><p>ODNR GIS boundaries and facilities are reference layers, not a legal opinion. Public boat ramp markers are conservatively filtered from ODNR Watercraft Facilities records; confirm access status and operating conditions with the managing agency. Historical migration corridors are generalized from a small marked-mallard study and must not be interpreted as precise GPS tracks or current-year forecasts.</p></section>
    <footer><span>© {new Date().getFullYear()} Southern Ohio Waterfowl HQ</span><span>Always verify current ODNR, federal, and property-specific regulations.</span><span>ODNR GIS · OpenFreeMap · Google Maps (when enabled)</span></footer>
    {showForm && <div className="modal-backdrop" onClick={()=>setShowForm(false)}><form className="modal" onSubmit={addSighting} onClick={e=>e.stopPropagation()}><button type="button" className="modal-close" onClick={()=>setShowForm(false)}>×</button><span className="eyebrow">FIELD NOTES</span><h2>Log a waterfowl sighting</h2><p className="muted">Map coordinates: {coords[1].toFixed(4)}, {coords[0].toFixed(4)}</p><label>Species<select value={species} onChange={e=>setSpecies(e.target.value)}>{["Mallard","Wood duck","Northern pintail","Blue-winged teal","Green-winged teal","Gadwall","Canada goose","Snow goose","Other"].map(s=><option key={s}>{s}</option>)}</select></label><label>Number observed<input type="number" min="1" max="10000" value={count} onChange={e=>setCount(Number(e.target.value))}/></label><label>Notes<textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={1000} placeholder="Habitat, behavior, conditions…"/></label><button className="primary full" type="submit">Save sighting</button><small className="muted">Public starter site: sightings are anonymous and visible to visitors. Do not submit sensitive/private blind coordinates.</small></form></div>}
  </main>;
}
function Layer({color,title,checked,onChange}:{color:string;title:string;checked:boolean;onChange:()=>void}) { return <label className="layer"><span className="layer-name"><i className="dot" style={{background:color}}/>{title}</span><input type="checkbox" checked={checked} onChange={onChange}/></label>; }
function Stat({label,value}:{label:string;value:string}) { return <div className="stat"><span>{label}</span><b>{value}</b></div>; }
export default App;
