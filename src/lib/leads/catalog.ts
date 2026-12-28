/**
 * What a team can sell and which businesses it can look for. Pure data, read by the office form
 * (what to offer), the lead search (what to ask Google) and the scoring (what counts as a fit).
 *
 * Search `label`s are stored on every scraped place and search task, so a label is never renamed
 * once it has shipped. Change its `title` or `hint` instead.
 */

export const OFFICE_TYPES = [
  { id: "WHOLESALE", label: "Wholesale", hint: "Sells in bulk to shops and businesses" },
  { id: "RETAIL", label: "Retail", hint: "Sells to customers over the counter" },
  { id: "DISTRIBUTOR", label: "Distributor", hint: "Brings brands to shops across an area" },
  { id: "MANUFACTURER", label: "Manufacturer", hint: "Makes the goods it sells" },
] as const;

/** A kind of office Rounds knows, like "WHOLESALE". Only these feed the place-based suggestion. */
export type BuiltInOfficeType = (typeof OFFICE_TYPES)[number]["id"];

/** A built-in kind, or one the admin typed, like "CUSTOM:franchise" (see `customOfficeTypeId`). */
export type OfficeType = BuiltInOfficeType | `CUSTOM:${string}`;

/** Who a search finds: shops that sell to the public, or the trade (wholesalers, suppliers, makers). */
export type Audience = "shops" | "trade";

/** One Google text search a team can switch on, shown to the admin as a business type. */
export type TargetDef = {
  /** Stable id. Stored on scraped places and search tasks. */
  label: string;
  /** What the admin reads, like "Shoe stores". */
  title: string;
  /** One line on who this finds. */
  hint: string;
  /** The text sent to Google. */
  query: string;
  audience: Audience;
};

/** How a category reads in a sentence: "Sells packaging and cleaning supplies", "Sells shoes". */
export type SellsAs = { stem: string; noun: string };

export type CategoryDef = {
  id: string;
  label: string;
  sellsAs: SellsAs;
  /** Business names that point to this category. Null for a category that is never inferred. */
  keywords: RegExp | null;
  /** Google place types that point to this category. */
  googleTypes: readonly string[];
  targets: readonly TargetDef[];
  /** False for a category kept only so older leads still read correctly. */
  selectable: boolean;
};

const target = (
  label: string,
  title: string,
  hint: string,
  query: string,
  audience: Audience,
): TargetDef => ({ label, title, hint, query, audience });

export const CATEGORIES: readonly CategoryDef[] = [
  {
    id: "SHOES",
    label: "Shoes and footwear",
    sellsAs: { stem: "shoes", noun: "" },
    keywords: /shoe|footwear|sandal|slipper|sneaker|boots?\b|jutta|chappal/i,
    googleTypes: ["shoe_store"],
    selectable: true,
    targets: [
      target("shoe store", "Shoe stores", "Shops selling shoes to customers", "shoe store", "shops"),
      target("sandal slipper shop", "Sandal and slipper shops", "Everyday footwear shops", "sandal and slipper shop", "shops"),
      target("sports shoe store", "Sports and sneaker stores", "Shops for running, sports and casual shoes", "sports shoe store", "shops"),
      target("footwear wholesale", "Footwear wholesalers", "Bulk sellers of shoes and sandals", "footwear wholesaler", "trade"),
      target("shoe manufacturer", "Shoe makers", "Workshops and factories making footwear", "shoe manufacturer", "trade"),
    ],
  },
  {
    id: "APPAREL",
    label: "Clothing and fashion",
    sellsAs: { stem: "clothing", noun: "" },
    keywords: /cloth|garment|apparel|fashion|boutique|textile|fabric|uniform|kapada|tailor/i,
    googleTypes: ["clothing_store"],
    selectable: true,
    targets: [
      target("clothing store", "Clothing stores", "Shops selling clothes to customers", "clothing store", "shops"),
      target("boutique", "Boutiques and fashion shops", "Smaller fashion and ladies wear shops", "boutique", "shops"),
      target("uniform supplier", "Uniform suppliers", "Schools and offices buy uniforms here", "uniform supplier", "shops"),
      target("garment wholesale", "Garment wholesalers", "Bulk sellers of ready-made clothes", "garment wholesaler", "trade"),
      target("garment factory", "Garment factories", "Makers of clothes and fabric goods", "garment manufacturer", "trade"),
    ],
  },
  {
    id: "ELECTRONICS",
    label: "Electronics and appliances",
    sellsAs: { stem: "electronics", noun: "" },
    keywords: /electronic|mobile|phone|laptop|computer|appliance|gadget|\btv\b|television/i,
    googleTypes: ["electronics_store", "cell_phone_store"],
    selectable: true,
    targets: [
      target("electronics store", "Electronics stores", "Shops selling gadgets and devices", "electronics store", "shops"),
      target("mobile shop", "Mobile phone shops", "Phones, chargers and accessories", "mobile phone shop", "shops"),
      target("appliance store", "Home appliance stores", "Fridges, washing machines and TVs", "home appliance store", "shops"),
      target("computer shop", "Computer and laptop shops", "New and refurbished computers", "computer store", "shops"),
      target("electronics wholesale", "Electronics wholesalers", "Bulk sellers of electronics", "electronics wholesaler", "trade"),
    ],
  },
  {
    id: "FURNITURE",
    label: "Furniture and home",
    sellsAs: { stem: "furniture", noun: "" },
    keywords: /furniture|sofa|mattress|bedding|interior|decor|carpentry/i,
    googleTypes: ["furniture_store", "home_goods_store"],
    selectable: true,
    targets: [
      target("furniture store", "Furniture stores", "Showrooms selling furniture", "furniture store", "shops"),
      target("home decor", "Home decor shops", "Lighting, curtains and decoration", "home decor store", "shops"),
      target("mattress store", "Mattress and bedding shops", "Beds, mattresses and linen", "mattress store", "shops"),
      target("interior designer", "Interior designers", "Studios that buy for client projects", "interior design", "trade"),
      target("furniture workshop", "Furniture workshops", "Carpenters and makers", "furniture workshop", "trade"),
    ],
  },
  {
    id: "HARDWARE",
    label: "Hardware and building",
    sellsAs: { stem: "hardware", noun: "" },
    keywords: /hardware|building material|cement|paint|plumb|sanitary|electrical|tools?\b|steel|pipe/i,
    googleTypes: ["hardware_store", "home_improvement_store"],
    selectable: true,
    targets: [
      target("hardware store", "Hardware stores", "Tools, fittings and fixings", "hardware store", "shops"),
      target("paint shop", "Paint shops", "Paints and wall finishes", "paint store", "shops"),
      target("electrical supplies", "Electrical supply shops", "Wires, switches and lighting", "electrical supplies store", "shops"),
      target("plumbing supplies", "Plumbing and sanitary shops", "Pipes, taps and bathroom fittings", "plumbing supplies store", "shops"),
      target("building materials", "Building material suppliers", "Cement, steel, bricks and timber", "building materials supplier", "trade"),
    ],
  },
  {
    id: "STATIONERY",
    label: "Stationery and books",
    sellsAs: { stem: "stationery", noun: "" },
    keywords: /stationer|book|print|school suppl|office suppl/i,
    googleTypes: ["book_store", "office_supply_store"],
    selectable: true,
    targets: [
      target("stationery shop", "Stationery shops", "Pens, paper and school supplies", "stationery shop", "shops"),
      target("book store", "Book stores", "Textbooks and general books", "book store", "shops"),
      target("office supplies", "Office supply stores", "Supplies for offices and businesses", "office supplies store", "shops"),
      target("printing press", "Printing presses", "Print shops that buy paper and ink", "printing press", "shops"),
      target("school supplies wholesale", "School supply wholesalers", "Bulk sellers of school goods", "school supplies wholesaler", "trade"),
    ],
  },
  {
    id: "PHARMACY",
    label: "Pharmacy and medical",
    sellsAs: { stem: "medical products", noun: "" },
    keywords: /pharma|medic|chemist|drug|surgical|clinic|health ?care/i,
    googleTypes: ["pharmacy", "drugstore", "doctor", "medical_clinic", "hospital", "dental_clinic"],
    selectable: true,
    targets: [
      target("pharmacy", "Pharmacies", "Medicine shops", "pharmacy", "shops"),
      target("medical supply", "Medical supply stores", "Equipment and consumables", "medical supply store", "shops"),
      target("clinic", "Clinics", "Clinics and polyclinics that stock supplies", "clinic", "shops"),
      target("pharma distributor", "Pharmaceutical distributors", "Wholesale medicine suppliers", "pharmaceutical distributor", "trade"),
      target("surgical equipment", "Surgical equipment dealers", "Hospital and clinic equipment", "surgical equipment supplier", "trade"),
    ],
  },
  {
    id: "COSMETICS",
    label: "Cosmetics and beauty",
    sellsAs: { stem: "beauty products", noun: "" },
    keywords: /cosmetic|beauty|salon|perfume|makeup|skincare|parlou?r/i,
    googleTypes: ["beauty_salon", "hair_care", "cosmetics_store"],
    selectable: true,
    targets: [
      target("cosmetics store", "Cosmetic and beauty shops", "Makeup and skincare shops", "cosmetics store", "shops"),
      target("perfume shop", "Perfume shops", "Fragrance and gift shops", "perfume store", "shops"),
      target("beauty salon", "Hair and beauty salons", "Salons and parlours that buy supplies", "beauty salon", "shops"),
      target("salon supplies", "Salon supply dealers", "Suppliers to salons", "salon supplies", "trade"),
      target("beauty wholesale", "Beauty product wholesalers", "Bulk sellers of cosmetics", "cosmetics wholesaler", "trade"),
    ],
  },
  {
    id: "GROCERY",
    label: "Grocery and food",
    sellsAs: { stem: "groceries", noun: "" },
    keywords: /grocer|supermarket|mart\b|kirana|provision|\bfmcg\b|bakery|sweets/i,
    googleTypes: ["supermarket", "grocery_store", "convenience_store", "bakery", "food_store"],
    selectable: true,
    targets: [
      target("grocery store", "Grocery stores", "Neighbourhood grocery shops", "grocery store", "shops"),
      target("supermarket", "Supermarkets", "Larger self-service stores", "supermarket", "shops"),
      target("convenience store", "Convenience stores", "Small shops open long hours", "convenience store", "shops"),
      target("bakery", "Bakeries and sweet shops", "Shops that buy ingredients and packaging", "bakery", "shops"),
      target("grocery wholesaler", "Grocery wholesalers", "Bulk sellers of food and household goods", "grocery wholesaler", "trade"),
    ],
  },
  {
    id: "AUTO",
    label: "Auto parts and vehicles",
    sellsAs: { stem: "auto parts", noun: "" },
    keywords: /auto|motor|spare parts|tyre|tire|garage|vehicle|car accessor|bike/i,
    googleTypes: ["auto_parts_store", "car_repair", "car_dealer", "motorcycle_dealer", "motorcycle_shop"],
    selectable: true,
    targets: [
      target("auto parts store", "Auto parts shops", "Spare parts for cars", "auto parts store", "shops"),
      target("motorcycle parts", "Motorcycle parts shops", "Spare parts and accessories for bikes", "motorcycle spare parts shop", "shops"),
      target("tyre shop", "Tyre shops", "New and used tyres", "tyre shop", "shops"),
      target("garage", "Garages and workshops", "Repair workshops that buy parts", "car repair garage", "shops"),
      target("auto parts wholesale", "Auto parts wholesalers", "Bulk sellers of spare parts", "auto parts wholesaler", "trade"),
    ],
  },
  {
    id: "PACKAGING",
    label: "Packaging",
    sellsAs: { stem: "packaging", noun: "supplies" },
    keywords: /packag|plastic|carton|\bbags?\b|paper cup|wrap|polythene/i,
    googleTypes: [],
    selectable: true,
    targets: [
      target("packaging", "Packaging suppliers", "Boxes, wrap and cartons for businesses", "packaging supplier", "trade"),
      target("plastic bags", "Plastic bag wholesalers", "Bulk sellers of bags and polythene", "plastic bag wholesaler", "trade"),
      target("carton boxes", "Carton and box makers", "Corrugated and printed boxes", "carton box manufacturer", "trade"),
      target("paper cups", "Paper cup and food packaging suppliers", "Cups, containers and takeaway packs", "paper cup supplier", "trade"),
    ],
  },
  {
    id: "CLEANING",
    label: "Cleaning supplies",
    sellsAs: { stem: "cleaning", noun: "supplies" },
    keywords: /clean|hygiene|sanit|detergent|soap|chemical|housekeeping|tissue/i,
    googleTypes: [],
    selectable: true,
    targets: [
      target("cleaning supplies", "Cleaning supply wholesalers", "Detergent, mops and tissue in bulk", "cleaning supplies wholesaler", "trade"),
      target("cleaning products", "Cleaning product suppliers", "Suppliers to shops and offices", "cleaning products supplier", "trade"),
      target("janitorial", "Janitorial and housekeeping suppliers", "Hotels and offices buy from these", "janitorial supplies", "trade"),
      target("detergent", "Detergent and soap distributors", "Distributors of washing products", "detergent distributor", "trade"),
    ],
  },
  {
    // Kept so leads found before categories became a choice still read correctly. Not offered to new teams.
    id: "PANTRY",
    label: "Pantry",
    sellsAs: { stem: "pantry goods", noun: "" },
    keywords: null,
    googleTypes: [],
    selectable: false,
    targets: [
      target("grocery wholesale", "Grocery wholesalers", "Bulk sellers of food", "grocery wholesaler", "trade"),
      target("fmcg distributor", "FMCG distributors", "Everyday goods distributors", "FMCG distributor", "trade"),
    ],
  },
];

/** The two searches that belong to no category. Only teams without a profile still run them. */
export const GENERIC_SEARCHES: readonly { label: string; query: string }[] = [
  { label: "wholesale", query: "wholesale store" },
  { label: "distributor", query: "distributor" },
];

/**
 * The searches a team ran before it could choose what it sells: packaging, cleaning and the
 * general wholesale searches. A team with no saved profile keeps running exactly these.
 */
export const LEGACY_SEARCH_LABELS: readonly string[] = [
  "wholesale",
  "distributor",
  "grocery wholesale",
  "fmcg distributor",
  "packaging",
  "plastic bags",
  "cleaning supplies",
  "cleaning products",
];

/**
 * What the admin chose for the team: the kinds of office it is, the product lines it sells, and which
 * searches run. A product line is a catalog id like "SHOES" or one the admin typed (see `customLineId`).
 */
export type LeadProfile = { officeTypes: OfficeType[]; categories: string[]; targets: string[] };

/** The most product lines one office can sell. Each line adds searches, and each search costs money. */
export const MAX_PRODUCT_LINES = 5;

/** The most kinds one office can be. More would say nothing the first few do not. */
export const MAX_OFFICE_TYPES = 5;

const OFFICE_TYPE_IDS: ReadonlySet<string> = new Set(OFFICE_TYPES.map((type) => type.id));

/** @returns True for a built-in kind, or a typed one whose name is valid */
export function isOfficeType(value: unknown): value is OfficeType {
  if (typeof value !== "string") return false;
  if (OFFICE_TYPE_IDS.has(value)) return true;
  return isCustomOfficeType(value) && customOfficeTypeId(value.slice(CUSTOM_PREFIX.length)) === value;
}

/**
 * A kind of office the admin typed, like "Franchise". Its id carries the name, like a typed product
 * line, so it needs no storage of its own. Typed kinds describe the office; they change no search.
 *
 * @param name - What the admin typed, like " Franchise "
 * @returns The id, like "CUSTOM:franchise", or null when the name cannot be one
 */
export function customOfficeTypeId(name: string): OfficeType | null {
  const clean = cleanCustomName(name);
  return clean ? `${CUSTOM_PREFIX}${clean}` : null;
}

export function isCustomOfficeType(id: string): id is `CUSTOM:${string}` {
  return id.startsWith(CUSTOM_PREFIX);
}

/** @returns The kind's name for a screen: "Wholesale", or "Franchise" for one the admin typed */
export function officeTypeLabel(id: string): string {
  const builtIn = OFFICE_TYPES.find((type) => type.id === id);
  if (builtIn) return builtIn.label;
  return isCustomOfficeType(id) ? capitalise(id.slice(CUSTOM_PREFIX.length)) : id;
}

/** @returns The categories an admin can pick, in the order they are offered */
export function selectableCategories(): CategoryDef[] {
  return CATEGORIES.filter((category) => category.selectable);
}

// A product line the admin typed, like "School bags". Its id carries the name, so the line needs no
// storage of its own and two teams that type the same name share the same Google searches.
const CUSTOM_PREFIX = "CUSTOM:";
const CUSTOM_SEARCH_PREFIX = "custom:";
export const CUSTOM_LINE_MIN_LENGTH = 3;
export const CUSTOM_LINE_MAX_LENGTH = 40;
const CUSTOM_NAME = /^[a-z0-9][a-z0-9 &'-]*$/;
const MIN_KEYWORD_LENGTH = 3;

const CUSTOM_TARGETS = [
  { kind: "shop", title: (name: string) => `${name} shops`, hint: "Shops that sell it to customers", query: (name: string) => `${name} shop`, audience: "shops" },
  { kind: "wholesale", title: (name: string) => `${name} wholesalers`, hint: "Bulk sellers and dealers", query: (name: string) => `${name} wholesaler`, audience: "trade" },
] as const;

/**
 * @param name - What the admin typed, like " School  Bags "
 * @returns The id of that product line, like "CUSTOM:school bags", or null when the name cannot be one
 */
export function customLineId(name: string): string | null {
  const clean = cleanCustomName(name);
  return clean ? `${CUSTOM_PREFIX}${clean}` : null;
}

/** @returns The typed name, lower case with single spaces, or null when it is too short, long or odd */
function cleanCustomName(name: string): string | null {
  const clean = name.trim().toLowerCase().replace(/\s+/g, " ");
  const valid = clean.length >= CUSTOM_LINE_MIN_LENGTH && clean.length <= CUSTOM_LINE_MAX_LENGTH && CUSTOM_NAME.test(clean);
  return valid ? clean : null;
}

export function isCustomLine(id: string): boolean {
  return id.startsWith(CUSTOM_PREFIX);
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches a business name that uses any real word of the line's name, singular or plural. */
function keywordsFor(name: string): RegExp | null {
  const stems = name
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= MIN_KEYWORD_LENGTH)
    .map((word) => escapeRegExp(word.replace(/(?:es|s)$/, "")));
  return stems.length > 0 ? new RegExp(stems.join("|"), "i") : null;
}

function customLine(id: string): CategoryDef | undefined {
  const name = id.slice(CUSTOM_PREFIX.length);
  if (customLineId(name) !== id) return undefined;
  const label = capitalise(name);
  return {
    id,
    label,
    sellsAs: { stem: name, noun: "" },
    keywords: keywordsFor(name),
    googleTypes: [],
    selectable: true,
    targets: CUSTOM_TARGETS.map((each) =>
      target(`${CUSTOM_SEARCH_PREFIX}${name}|${each.kind}`, each.title(label), each.hint, each.query(name), each.audience),
    ),
  };
}

/** @returns The catalog line, or the line the admin typed, or undefined for an id that is neither */
export function findCategory(id: string): CategoryDef | undefined {
  return CATEGORIES.find((category) => category.id === id) ?? (isCustomLine(id) ? customLine(id) : undefined);
}

/** @returns The line that owns a search the admin typed a line for, read from the search label alone */
export function customLineForSearch(label: string): CategoryDef | undefined {
  if (!label.startsWith(CUSTOM_SEARCH_PREFIX)) return undefined;
  const name = label.slice(CUSTOM_SEARCH_PREFIX.length).split("|")[0] ?? "";
  return findCategory(`${CUSTOM_PREFIX}${name}`);
}

/** @returns The category's name for a screen, or the raw id when an old lead names one that is gone */
export function categoryLabel(id: string): string {
  return findCategory(id)?.label ?? id;
}

/**
 * @param categoryIds - The product lines chosen
 * @param targets - Search labels to check
 * @returns True when every line is offered, every label belongs to one of them, no label repeats,
 *   and every line has at least one business type to find
 */
export function ownsTargets(categoryIds: readonly string[], targets: readonly string[]): boolean {
  const lines = categoryIds.map(findCategory);
  if (lines.length === 0 || lines.some((line) => !line?.selectable)) return false;
  if (new Set(targets).size !== targets.length) return false;
  const owner = new Map(lines.flatMap((line) => line!.targets.map((each) => [each.label, line!.id] as const)));
  if (!targets.every((label) => owner.has(label))) return false;
  const covered = new Set(targets.map((label) => owner.get(label)));
  return lines.every((line) => covered.has(line!.id));
}

type StoredProfile = {
  officeType?: string | null;
  officeTypes?: readonly string[] | null;
  category?: string | null;
  categories?: readonly string[] | null;
  targets: readonly string[];
};

/** Lists win; the single fields are how profiles were saved before an office could sell several lines. */
function storedList(list: readonly string[] | null | undefined, single: string | null | undefined): string[] {
  if (list && list.length > 0) return [...new Set(list)];
  return single ? [single] : [];
}

/**
 * Cleans a stored profile so a catalog change never breaks a team: unknown values are dropped, and a
 * profile left with nothing to search reads as no profile.
 */
export function readProfile(stored: StoredProfile | null | undefined): LeadProfile | null {
  if (!stored) return null;
  const officeTypes = storedList(stored.officeTypes, stored.officeType).filter(isOfficeType).slice(0, MAX_OFFICE_TYPES);
  const lines = storedList(stored.categories, stored.category)
    .map(findCategory)
    .filter((line): line is CategoryDef => line?.selectable === true)
    .slice(0, MAX_PRODUCT_LINES);
  const owned = new Set(lines.flatMap((line) => line.targets.map((each) => each.label)));
  const targets = [...new Set(stored.targets)].filter((label) => owned.has(label));
  const searched = lines.filter((line) => line.targets.some((each) => targets.includes(each.label)));
  if (officeTypes.length === 0 || searched.length === 0) return null;
  return { officeTypes, categories: searched.map((line) => line.id), targets };
}

/** @returns The search labels a team runs: its chosen business types, or the original set without a profile */
export function searchLabelsFor(profile: LeadProfile | null): readonly string[] {
  return profile ? profile.targets : LEGACY_SEARCH_LABELS;
}
