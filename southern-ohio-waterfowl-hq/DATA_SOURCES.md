# Data source register

| Layer / information | Source | Use | Important limitation |
|---|---|---|---|
| ODNR Division of Wildlife property polygons | ODNR ArcGIS MapServer layer 8 | Yellow property outlines | Property boundaries do not certify hunting permission |
| ODNR watercraft facilities | ODNR ArcGIS MapServer layer 4 | Candidate public ramps, strict public-access + ramp filter | May omit records with incomplete attributes; verify at ODNR access map |
| Hunting rules and property maps | ODNR Hunting Regulations and Areas Map | Legal verification reference | Must inspect current property-specific rules and posted closures |
| Public boat access | ODNR Where to Boat in Ohio | Cross-check launch status | Always confirm managing agency, hours, fees, and operating status |
| Long-term waterfowl observations | ODNR Bi-weekly Waterfowl Survey | Future historical count comparisons | 1985-present dataset requires account and access approval |
| Historical marked-mallard movements | Winous 2015 and 2016 WPMC Annual Reports | Generalized historic route corridors | Small transmitter sample; not a statewide flight-path model |
| Basemap satellite imagery | Google Maps Platform Map Tiles API | Visual satellite basemap | API key, billing, attribution, and strict use policies apply |

## Legal status taxonomy planned for the next phase

- **ODNR property boundary:** property outline only.
- **Public hunting designation verified:** a current official regulation/map source explicitly designates the location for public hunting.
- **Waterfowl access verified:** current property rules explicitly allow waterfowl hunting in the relevant unit/zone and access method.
- **Restricted / closed:** official source or current posted closure indicates no hunting or restricted access.
- **Unknown / needs verification:** do not show as legal hunting ground until reviewed.

Never infer legal access from satellite imagery, public ownership alone, a boat ramp location, or historical bird sightings.
