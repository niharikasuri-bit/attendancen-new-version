// Sample boundary data for the template's "Where will attendance be taken?" step:
// 1 state, 6 LGAs, 14 wards and 96 settlements, each linked to the boundary above it.

const WARDS_BY_LGA = {
  Toro: ["Rishi", "Tilden Fulani", "Jama'a", "Lame"],
  Bauchi: ["Dan Iya", "Makama"],
  Alkaleri: ["Gar", "Pali"],
  Ningi: ["Burra", "Kafin Zaki"],
  "Tafawa Balewa": ["Bununu", "Lere"],
  Dass: ["Baraza", "Bundot"],
};

// 8 x 12 = 96 different settlement names.
const FIRST = ["Tudun", "Sabon", "Gidan", "Unguwar", "Kofar", "Bakin", "Kurmin", "Dan"];
const SECOND = ["Wada", "Gari", "Dutse", "Sarki", "Fada", "Kwano", "Liman", "Ruwa", "Kasuwa", "Mai", "Dawa", "Bawa"];
const SETTLEMENT_NAMES = Array.from({ length: 96 }, (_, k) => `${FIRST[k % 8]} ${SECOND[(Math.floor(k / 8) + 5 * (k % 8)) % 12]}`);

export const STATES = [{ name: "Bauchi" }];
export const LGAS = Object.keys(WARDS_BY_LGA).map((name) => ({ name, parent: "Bauchi" }));
export const WARDS = LGAS.flatMap((l) => WARDS_BY_LGA[l.name].map((name) => ({ name, parent: l.name })));
// 7 settlements in each ward, except the last two wards with 6: 96 in all.
const PER_WARD = WARDS.map((_, i) => (i >= WARDS.length - 2 ? 6 : 7));
export const SETTLEMENTS = WARDS.flatMap((w, i) => {
  const start = PER_WARD.slice(0, i).reduce((a, b) => a + b, 0);
  return SETTLEMENT_NAMES.slice(start, start + PER_WARD[i]).map((name) => ({ name, parent: w.name }));
});

const BY_LEVEL = { State: STATES, LGA: LGAS, Ward: WARDS, Settlement: SETTLEMENTS };
export const AREA_LEVELS = ["State", "LGA", "Ward", "Settlement"];
export const emptyAreas = () => ({ State: [], LGA: [], Ward: [], Settlement: [] });

const CHILD = { State: "LGA", LGA: "Ward", Ward: "Settlement" };
/** How many boundaries a level has, and how to say it: "6 LGAs", "1 ward". */
export const levelTotal = (level) => BY_LEVEL[level].length;
export const countOf = (n, level) => `${n} ${level === "LGA" ? (n === 1 ? "LGA" : "LGAs") : `${level.toLowerCase()}${n === 1 ? "" : "s"}`}`;

/**
 * Boundaries offered at a level: always all of them, so a supervisor's boundaries can be picked at any level,
 * in any order. Each option shows how many boundaries sit under it.
 */
export function areaOptions(level) {
  const child = CHILD[level];
  return BY_LEVEL[level].map((b) => ({ value: b.name, meta: child ? countOf(BY_LEVEL[child].filter((c) => c.parent === b.name).length, child) : undefined }));
}

/** Every level can be picked from, in any order. */
export const areaOpen = () => true;

/** Set one level's picks. Picks at other levels are left as they are. */
export function setArea(areas, level, picked) {
  return { ...emptyAreas(), ...areas, [level]: picked };
}

/** The levels with at least one boundary picked, broadest first. */
export const levelsOf = (areas) => AREA_LEVELS.filter((l) => (areas?.[l] ?? []).length > 0);
