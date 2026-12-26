// 가져오기용 일정 파일 검사. 문제는 "items[3].time: ..." 처럼 위치와 함께 모두 모은다.
export type TripFile = {
  trip: { import_key: string; title: string; start_date: string; end_date: string; city?: string | null };
  items: { booking_status?: string | null }[];
  checklist?: unknown[] | null;
  candidates?: unknown[] | null;
  people?: string[] | null;
};

const STATUSES = ["none", "needed", "booked", "walk_in"];
const isObj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isTime = (v: unknown) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const isUrl = (v: unknown) => typeof v === "string" && /^https?:\/\//i.test(v);
function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(v);
}

export function checkTripFile(text: string): { file: TripFile; errors: [] } | { file: null; errors: string[] } {
  let p: any;
  try {
    p = JSON.parse(text);
  } catch (e: any) {
    return { file: null, errors: [`JSON 형식이 아니에요: ${e.message}`] };
  }
  const errors: string[] = [];
  const bad = (where: string, why: string) => errors.push(`${where}: ${why}`);
  if (!isObj(p)) return { file: null, errors: ["파일 맨 바깥이 { } 객체여야 해요"] };
  if (p.version !== 1) bad("version", "지원하는 버전은 1이에요");

  const optional = (where: string, v: unknown, test: (v: unknown) => boolean, why: string) => {
    if (v !== null && v !== undefined && !test(v)) bad(where, why);
  };
  const isString = (v: unknown) => typeof v === "string";
  // 비어 있어도 되는 배열. 배열이면 항목마다 each 를 부른다
  const list = (where: string, v: unknown, each: (x: any, at: string) => void) => {
    if (v === undefined || v === null) return;
    if (!Array.isArray(v)) return bad(where, "목록 [ ] 이어야 해요");
    v.forEach((x, i) => each(x, `${where}[${i}]`));
  };
  const objects = (where: string, v: unknown, each: (x: Record<string, any>, at: string) => void) =>
    list(where, v, (x, at) => (isObj(x) ? each(x, at) : bad(at, "{ } 객체여야 해요")));

  const t = p.trip;
  if (!isObj(t)) bad("trip", "여행 정보가 없어요");
  else {
    if (!isText(t.import_key)) bad("trip.import_key", "중복 확인용 이름이 필요해요");
    if (!isText(t.title)) bad("trip.title", "여행 이름이 필요해요");
    if (!isDate(t.start_date)) bad("trip.start_date", "YYYY-MM-DD 날짜여야 해요");
    if (!isDate(t.end_date)) bad("trip.end_date", "YYYY-MM-DD 날짜여야 해요");
    if (isDate(t.start_date) && isDate(t.end_date) && t.end_date < t.start_date)
      bad("trip.end_date", "시작일보다 빨라요");
    optional("trip.city", t.city, isString, "글자여야 해요");
    optional("trip.lodging", t.lodging, isObj, "{ } 객체여야 해요");
    optional("trip.flights", t.flights, isObj, "{ } 객체여야 해요");
  }

  if (!Array.isArray(p.items) || !p.items.length) bad("items", "일정이 하나 이상 있어야 해요");
  else
    objects("items", p.items, (x, at) => {
      if (!isText(x.place)) bad(`${at}.place`, "장소 이름이 필요해요");
      if (!isDate(x.day_date)) bad(`${at}.day_date`, "YYYY-MM-DD 날짜여야 해요");
      else if (isObj(t) && isDate(t.start_date) && isDate(t.end_date) && (x.day_date < t.start_date || x.day_date > t.end_date))
        bad(`${at}.day_date`, "여행 기간 밖이에요");
      optional(`${at}.time`, x.time, isTime, "HH:MM 시각이어야 해요");
      optional(`${at}.end_time`, x.end_time, isTime, "HH:MM 시각이어야 해요");
      optional(`${at}.booking_status`, x.booking_status, (v) => STATUSES.includes(v as string), `${STATUSES.join(", ")} 중 하나여야 해요`);
      optional(`${at}.is_optional`, x.is_optional, (v) => typeof v === "boolean", "true 또는 false 여야 해요");
      for (const k of ["category", "note", "map_query", "price_text", "people_note"])
        optional(`${at}.${k}`, x[k], isString, "글자여야 해요");
      objects(`${at}.links`, x.links, (l, la) => {
        if (!isText(l.label)) bad(`${la}.label`, "이름이 필요해요");
        if (!isUrl(l.url)) bad(`${la}.url`, "http 주소여야 해요");
      });
      objects(`${at}.alternatives`, x.alternatives, (a, aa) => {
        if (!isText(a.name)) bad(`${aa}.name`, "이름이 필요해요");
      });
    });

  list("people", p.people, (x, at) => { if (!isText(x)) bad(at, "이름이 필요해요"); });
  objects("checklist", p.checklist, (x, at) => {
    if (!isText(x.title)) bad(`${at}.title`, "할 일이 필요해요");
    optional(`${at}.due_date`, x.due_date, isDate, "YYYY-MM-DD 날짜여야 해요");
    optional(`${at}.url`, x.url, isUrl, "http 주소여야 해요");
  });
  objects("candidates", p.candidates, (x, at) => {
    if (!isText(x.name)) bad(`${at}.name`, "이름이 필요해요");
    optional(`${at}.votes`, x.votes, Number.isInteger, "정수여야 해요");
  });

  if (errors.length) return { file: null, errors };
  // 예약 완료는 사람이 앱에서 직접 확인해야만 붙는다
  for (const x of p.items) if (x.booking_status === "booked") x.booking_status = "needed";
  return { file: p as TripFile, errors: [] };
}
