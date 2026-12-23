export const ohioCenter: [number, number] = [-82.8, 40.2];

// Official ODNR GIS service endpoints are proxied through the Cloudflare Worker.
// These are property/facility layers, NOT a legal determination that a specific
// parcel, shoreline, dock, or water surface is open to waterfowl hunting.
export const odnrSources = {
  service: "https://gis-dev.ohiodnr.gov/arcgis/rest/services/OIT_Services/ODNR_ODNR_Lands_Public_nolakes/MapServer",
  wildlifeLayer: 8,
  watercraftFacilitiesLayer: 4,
  huntingMap: "https://ohiodnr.gov/business-and-industry/services-to-business-industry/gis-mapping-services/hunting-regulations-map",
  boatAccessMap: "https://ohiodnr.gov/business-and-industry/services-to-business-industry/gis-mapping-services/boat-access-amenities-ohio",
  regulations: "https://ohiodnr.gov/buy-and-apply/hunting-fishing-boating/hunting-resources/hunting-regulations"
};

// Generalized routes based on the 2015/2016 Winous Waterfowl Monitoring Program
// annual reports. These lines are schematic regional corridors, not digitized
// GPS fixes or a forecast. They should never be presented as exact flight paths.
export const historicalMigration = {
  type: "FeatureCollection" as const,
  features: [
    {
      type: "Feature" as const,
      properties: {
        title: "Sandusky Bay → Akron/Canton region",
        species: "Mallard",
        period: "December 2015",
        category: "Historical research corridor",
        source: "Winous 2015 WPMC Annual Report",
        note: "The report describes a marked mallard moving east toward the Akron/Canton area. Generalized for display; not an exact track."
      },
      geometry: { type: "LineString" as const, coordinates: [[-82.75,41.35],[-82.1,41.05],[-81.55,40.85]] }
    },
    {
      type: "Feature" as const,
      properties: {
        title: "Sandusky Bay → Columbus → northern Kentucky region",
        species: "Mallard",
        period: "December 2015",
        category: "Historical research corridor",
        source: "Winous 2015 WPMC Annual Report",
        note: "The report describes marked mallards taking a traditional route south toward areas around Columbus and one bird reaching southern Kentucky. Generalized for display; not an exact track."
      },
      geometry: { type: "LineString" as const, coordinates: [[-82.75,41.35],[-82.95,40.6],[-82.99,39.96],[-83.35,39.0],[-84.45,38.15]] }
    },
    {
      type: "Feature" as const,
      properties: {
        title: "Sandusky Bay → eastern Ohio / Pennsylvania direction",
        species: "Mallard",
        period: "December 2015",
        category: "Historical research corridor",
        source: "Winous 2015 WPMC Annual Report",
        note: "The report notes an eastward movement into Pennsylvania by one marked bird. Generalized for display; not an exact track."
      },
      geometry: { type: "LineString" as const, coordinates: [[-82.75,41.35],[-81.7,41.0],[-80.6,40.55]] }
    }
  ]
};
