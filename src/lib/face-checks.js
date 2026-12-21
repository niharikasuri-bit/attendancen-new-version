// Face checks: the wait between them is worked out from the first and last check and how many there are a day.
// Assumption until the PRD says otherwise: the checks are spread evenly between the first and the last.

const minutes = (t) => {
  const [h, m] = (t ?? "").split(":").map(Number);
  return h * 60 + m;
};

/** "6 hours", "2 hours 30 min", "45 min"; null when there is no wait (one check a day) or the times don't work. */
export function faceGap(setup) {
  const n = Number(setup.faceChecks);
  if (!(n > 1) || !setup.faceFrom || !setup.faceTo) return null;
  const span = minutes(setup.faceTo) - minutes(setup.faceFrom);
  if (span <= 0) return null;
  const gap = Math.round(span / (n - 1));
  const h = Math.floor(gap / 60);
  const m = gap % 60;
  return [h ? `${h} ${h === 1 ? "hour" : "hours"}` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** One check a day has no last check and no wait. */
export const oneFaceCheck = (setup) => setup.faceChecks === "1";
