import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ClipboardPaste, Search, X } from "lucide-react";
import { AREA_LEVELS, LGAS, SETTLEMENTS, STATES, WARDS, countOf, emptyAreas, levelTotal, levelsOf } from "@/lib/boundaries";
import { Checkbox, RadioDot } from "@/components/flow-controls";

/*
 * Two ways to pick boundaries, shown side by side for comparison:
 *  A "list":  pick the level, then tick names in one searchable list (each name shows the boundaries above it).
 *  B "grouped": pick the level, then tick names in a list grouped from the state down, where ticking a group ticks everything under it.
 * Both keep picks at one level only: one register for each boundary picked.
 */

const BY_LEVEL = { State: STATES, LGA: LGAS, Ward: WARDS, Settlement: SETTLEMENTS };
const PARENT_LEVEL = { LGA: "State", Ward: "LGA", Settlement: "Ward" };
const key = (level, name) => `${level}|${name}`;
const parentOf = Object.fromEntries(AREA_LEVELS.flatMap((l) => BY_LEVEL[l].map((b) => [key(l, b.name), b.parent ? key(PARENT_LEVEL[l], b.parent) : null])));
const nameOf = (k) => k.split("|")[1];
const levelOfKey = (k) => k.split("|")[0];
/** "Bauchi › Toro › Rishi": the boundaries above one boundary, broadest first. */
const pathOf = (k) => {
  const out = [];
  for (let p = parentOf[k]; p; p = parentOf[p]) out.unshift(nameOf(p));
  return out;
};
/** Every boundary at `level` under the boundary `k` (or `k` itself when it is at that level). */
const leavesUnder = (k, level) => {
  if (levelOfKey(k) === level) return [nameOf(k)];
  return BY_LEVEL[level].filter((b) => {
    for (let p = key(level, b.name); p; p = parentOf[p]) if (p === k) return true;
    return false;
  }).map((b) => b.name);
};
const childrenOf = (k) => {
  const l = AREA_LEVELS[AREA_LEVELS.indexOf(levelOfKey(k)) + 1];
  return l ? BY_LEVEL[l].filter((b) => b.parent === nameOf(k)).map((b) => key(l, b.name)) : [];
};
const LEVEL_WORD = { State: "state", LGA: "LGA", Ward: "ward", Settlement: "settlement" };

/** Bold the part of `text` that matches the search. */
function Mark({ text, q }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-[2px] bg-[#FBEEE8] px-px font-bold text-[#363636]">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

const LevelTag = ({ level }) => <span className="shrink-0 rounded-sm border border-[#D6D5D4] bg-white px-1.5 py-px text-xs font-normal text-[#505A5F]">{level}</span>;

/** Paste names copied from a sheet: one per line or separated by commas. A group name ticks everything under it. */
function PasteBox({ level, onAdd, onClose }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const add = () => {
    const names = text.split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean);
    const found = [];
    const missing = [];
    const upTo = AREA_LEVELS.slice(0, AREA_LEVELS.indexOf(level) + 1);
    for (const n of names) {
      const hits = upTo.flatMap((l) => BY_LEVEL[l].filter((b) => b.name.toLowerCase() === n.toLowerCase()).map((b) => key(l, b.name)));
      if (hits.length) found.push(...hits.flatMap((k) => leavesUnder(k, level)));
      else missing.push(n);
    }
    onAdd([...new Set(found)]);
    setResult({ added: new Set(found).size, missing });
    setText("");
  };
  return (
    <div className="mt-3 rounded-md border border-[#D6D5D4] bg-white p-3">
      <label htmlFor={`paste-${level}`} className="text-sm font-bold text-[#363636]">
        Paste names
      </label>
      <p className="text-xs text-[#505A5F]">One per line, or separated by commas. An LGA or ward name adds everything under it.</p>
      <textarea id={`paste-${level}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} className="mt-2 w-full rounded-md border border-[#505A5F] bg-white px-3 py-2 text-sm" placeholder={"Tudun Wada\nSabon Gari"} />
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={add} disabled={!text.trim()} className="h-8 rounded-md bg-[#C84C0E] px-4 text-sm font-semibold text-white disabled:opacity-50">
          Add Names
        </button>
        <button type="button" onClick={onClose} className="text-sm font-semibold text-[#C84C0E]">
          Close
        </button>
      </div>
      {result && (
        <p className="mt-2 text-sm text-[#363636]" aria-live="polite">
          {countOf(result.added, level)} added.
          {result.missing.length > 0 && (
            <span className="text-[#B91900]">
              {" "}
              {result.missing.length} not found: {result.missing.join(", ")}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/** Search box with the match count and a Paste link beside it. */
function SearchBar({ id, q, setQ, count, onPaste }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-[260px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#505A5F]" aria-hidden />
        <input id={id} type="text" aria-label="Search boundaries" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="h-10 w-full rounded-md border border-[#505A5F] bg-white pl-9 pr-9 text-sm" />
        {q && (
          <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#505A5F]">
            <X className="size-4" />
          </button>
        )}
      </div>
      {q && (
        <span className="text-sm text-[#505A5F]" aria-live="polite">
          {count} {count === 1 ? "match" : "matches"}
        </span>
      )}
      <button type="button" onClick={onPaste} className="flex items-center gap-1.5 text-sm font-semibold text-[#C84C0E]">
        <ClipboardPaste className="size-4" aria-hidden /> Paste a List
      </button>
    </div>
  );
}

/** Version A: one flat list at the level picked; each row shows the boundaries above it. */
function FlatList({ level, picked, setPicked, q }) {
  const rows = BY_LEVEL[level]
    .map((b) => ({ name: b.name, path: pathOf(key(level, b.name)) }))
    .filter((r) => !q || [r.name, ...r.path].some((t) => t.toLowerCase().includes(q.toLowerCase())));
  const allOn = rows.length > 0 && rows.every((r) => picked.includes(r.name));
  const someOn = rows.some((r) => picked.includes(r.name));
  const setRows = (on) => setPicked(on ? [...new Set([...picked, ...rows.map((r) => r.name)])] : picked.filter((n) => !rows.some((r) => r.name === n)));
  return (
    <div className="mt-3 max-h-80 overflow-auto rounded-md border border-[#D6D5D4]">
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-[#505A5F]">No boundaries match “{q}”.</p>
      ) : (
        <>
          <button type="button" role="checkbox" aria-checked={allOn ? "true" : someOn ? "mixed" : "false"} onClick={() => setRows(!allOn)} className="sticky top-0 z-10 flex w-full items-center gap-3 border-b border-[#D6D5D4] bg-white px-4 py-2.5 text-left">
            <Checkbox checked={allOn} indeterminate={!allOn && someOn} size="size-4.5" />
            <span className="text-sm font-semibold text-[#C84C0E]">{q ? `Select All ${rows.length} Matches` : "Select All"}</span>
          </button>
          {rows.map((r) => {
            const on = picked.includes(r.name);
            return (
              <button key={r.name} type="button" role="checkbox" aria-checked={on} onClick={() => setPicked(on ? picked.filter((n) => n !== r.name) : [...picked, r.name])} className="flex w-full items-center gap-3 border-b border-[#EEEEEE] px-4 py-2 text-left last:border-b-0 hover:bg-[#FAFAFA]">
                <Checkbox checked={on} size="size-4.5" />
                <span className="text-sm font-semibold text-[#363636]">
                  <Mark text={r.name} q={q} />
                </span>
                {r.path.length > 0 && (
                  <span className="ml-auto truncate text-xs text-[#505A5F]">
                    {r.path.map((p, i) => (
                      <Fragment key={i}>
                        {i > 0 && " › "}
                        <Mark text={p} q={q} />
                      </Fragment>
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}

/** Version B: grouped from the state down to the level picked; a group's tick covers everything under it. */
function GroupedList({ level, picked, setPicked, q }) {
  const [open, setOpen] = useState(() => new Set([key("State", "Bauchi")]));
  const depth = AREA_LEVELS.indexOf(level);
  const ql = q.toLowerCase();
  const hit = (k) => nameOf(k).toLowerCase().includes(ql);
  // While searching: show a boundary if it matches, sits under a match, or has a match under it.
  const visible = useMemo(() => {
    if (!q) return null;
    const show = new Set();
    const walk = (k, ancestorHit) => {
      const self = hit(k);
      let below = false;
      if (AREA_LEVELS.indexOf(levelOfKey(k)) < depth) for (const c of childrenOf(k)) below = walk(c, ancestorHit || self) || below;
      if (self || below || ancestorHit) show.add(k);
      return self || below;
    };
    walk(key("State", "Bauchi"), false);
    return show;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, level]);
  const matches = visible ? [...visible].filter(hit).length : 0;

  const row = (k, indent) => {
    if (visible && !visible.has(k)) return null;
    const l = levelOfKey(k);
    const leaf = l === level;
    const leaves = leavesUnder(k, level);
    const n = leaves.filter((x) => picked.includes(x)).length;
    const allOn = n === leaves.length;
    const toggle = () => setPicked(allOn ? picked.filter((x) => !leaves.includes(x)) : [...new Set([...picked, ...leaves])]);
    // While searching, groups open by themselves when something under them matches.
    const expanded = !leaf && (visible ? childrenOf(k).some((c) => visible.has(c)) && (!hit(k) || open.has(k)) : open.has(k));
    return (
      <Fragment key={k}>
        <div className="flex items-center border-b border-[#EEEEEE] hover:bg-[#FAFAFA]" style={{ paddingLeft: 8 + indent * 24 }}>
          {leaf ? (
            <span className="w-8" />
          ) : (
            <button type="button" aria-label={`${expanded ? "Close" : "Open"} ${nameOf(k)}`} aria-expanded={expanded} onClick={() => setOpen((s) => { const t = new Set(s); t.has(k) ? t.delete(k) : t.add(k); return t; })} className="flex size-8 items-center justify-center text-[#505A5F]">
              {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
            </button>
          )}
          <button type="button" role="checkbox" aria-checked={allOn ? "true" : n ? "mixed" : "false"} onClick={toggle} className="flex min-w-0 flex-1 items-center gap-3 py-2 pr-4 text-left">
            <Checkbox checked={allOn} indeterminate={!allOn && n > 0} size="size-4.5" />
            <span className={`text-sm text-[#363636] ${leaf ? "font-semibold" : "font-bold"}`}>
              <Mark text={nameOf(k)} q={q} />
            </span>
            <LevelTag level={l} />
            {!leaf && (
              <span className="ml-auto shrink-0 text-xs text-[#505A5F]">
                {n ? `${n} of ` : ""}
                {countOf(leaves.length, level)}
              </span>
            )}
          </button>
        </div>
        {expanded && childrenOf(k).map((c) => row(c, indent + 1))}
      </Fragment>
    );
  };
  return (
    <>
      {q && <span className="sr-only" aria-live="polite">{matches} matches</span>}
      <div className="mt-3 max-h-80 overflow-auto rounded-md border border-[#D6D5D4]">
        {visible && visible.size === 0 ? <p className="px-4 py-6 text-center text-sm text-[#505A5F]">No boundaries match “{q}”.</p> : row(key("State", "Bauchi"), 0)}
      </div>
    </>
  );
}

/** Count of matches for the search bar, the same for both versions. */
function matchCount(level, q, version) {
  if (!q) return 0;
  const ql = q.toLowerCase();
  if (version === "a") return BY_LEVEL[level].filter((b) => [b.name, ...pathOf(key(level, b.name))].some((t) => t.toLowerCase().includes(ql))).length;
  return AREA_LEVELS.slice(0, AREA_LEVELS.indexOf(level) + 1).reduce((n, l) => n + BY_LEVEL[l].filter((b) => b.name.toLowerCase().includes(ql)).length, 0);
}

/** "12 wards selected, in 3 LGAs" */
function summary(level, picked) {
  if (!picked.length) return `No ${LEVEL_WORD[level]}s selected yet`;
  const up = PARENT_LEVEL[level];
  const parents = up ? new Set(picked.map((n) => nameOf(parentOf[key(level, n)]))) : null;
  return `${countOf(picked.length, level)} selected${parents && up !== "State" ? `, in ${countOf(parents.size, up)}` : ""}`;
}

/**
 * areas: { State: [], LGA: [], Ward: [], Settlement: [] } with picks at one level.
 * onChange gets the same shape back.
 */
export function BoundaryPicker({ id, version, areas, onChange }) {
  const [level, setLevel] = useState(() => levelsOf(areas).at(-1) ?? "");
  const [q, setQ] = useState("");
  const [paste, setPaste] = useState(false);
  const picked = level ? areas?.[level] ?? [] : [];
  const setPicked = (list) => onChange({ ...emptyAreas(), [level]: BY_LEVEL[level].map((b) => b.name).filter((n) => list.includes(n)) });
  const chooseLevel = (l) => {
    setLevel(l);
    setQ("");
    onChange(emptyAreas());
  };
  return (
    <div>
      <p id={`${id}-lvl`} className="text-sm font-bold text-[#363636]">
        Make one register for each <span className="text-[#B91900]">*</span>
      </p>
      <div role="radiogroup" aria-labelledby={`${id}-lvl`} className="mt-2 flex flex-wrap gap-2">
        {AREA_LEVELS.map((l) => (
          <button key={l} type="button" role="radio" aria-checked={level === l} onClick={() => chooseLevel(l)} className={`flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold ${level === l ? "border-[#C84C0E] bg-[#FBEEE8] text-[#0B4B66]" : "border-[#D6D5D4] bg-white text-[#363636]"}`}>
            <RadioDot selected={level === l} />
            {l} <span className="font-normal text-[#505A5F]">({levelTotal(l)})</span>
          </button>
        ))}
      </div>

      {level && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-bold text-[#363636]">Which {LEVEL_WORD[level]}s?</p>
          <SearchBar id={`${id}-q`} q={q} setQ={setQ} count={matchCount(level, q, version)} onPaste={() => setPaste((p) => !p)} />
          {paste && <PasteBox level={level} onAdd={(names) => setPicked([...new Set([...picked, ...names])])} onClose={() => setPaste(false)} />}
          {version === "a" ? <FlatList level={level} picked={picked} setPicked={setPicked} q={q} /> : <GroupedList level={level} picked={picked} setPicked={setPicked} q={q} />}
          <div className="mt-2 flex items-center justify-between text-sm" aria-live="polite">
            <span className="font-bold text-[#0B4B66]">{summary(level, picked)}</span>
            {picked.length > 0 && (
              <button type="button" onClick={() => setPicked([])} className="font-semibold text-[#C84C0E]">
                Clear All
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
