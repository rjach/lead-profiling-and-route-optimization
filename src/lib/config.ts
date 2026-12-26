/** The office every route starts and ends at. Change the pin here. */
export const OFFICE = {
  name: "NEPA Works, Jaya Bageshwori Road, Kathmandu",
  lat: 27.7117214,
  lng: 85.3405461,
} as const;

/** Businesses farther than this from the office are not added as leads. */
export const LEAD_SEARCH_RADIUS_KM = 4;
