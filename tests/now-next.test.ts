import test from "node:test";
import assert from "node:assert/strict";
import { pickNowNext } from "../lib/now-next.ts";
import { toTokyo } from "../lib/date.ts";

const D1 = "2030-01-01", D2 = "2030-01-02", D3 = "2030-01-03";
const item = (id: string, day_date: string, time: string | null, more = {}): any => ({
  id, day_date, time, place: id, sort_order: 0, visited_at: null, is_optional: false, end_time: null, ...more,
});
const seen = { visited_at: "2030-01-01T00:00:00Z" };
const pick = (items: any[], date: string, time: string, fold = false) => {
  const r = pickNowNext(items, D1, { date, time }, fold);
  return [r.kind, "item" in r ? r.item.id : null];
};
const day = [item("c", D1, "15:00"), item("a", D1, "9:00"), item("b", D1, "12:00"), item("d", D2, "08:00")];

test("여행 전", () => assert.deepEqual(pick(day, "2029-12-31", "23:59"), ["before", null]));
test("첫 일정 전에는 첫 일정이 다음", () => assert.deepEqual(pick(day, D1, "08:59"), ["next", "a"]));
test("시작 시각부터 다음 일정 직전까지 지금", () => {
  assert.deepEqual(pick(day, D1, "09:00"), ["now", "a"]);
  assert.deepEqual(pick(day, D1, "11:59"), ["now", "a"]);
  assert.deepEqual(pick(day, D1, "12:00"), ["now", "b"]);
});
test("도장을 찍으면 아직 안 간 다음 일정으로", () => {
  const items = [item("a", D1, "09:00", seen), item("b", D1, "12:00", seen), item("c", D1, "15:00")];
  assert.deepEqual(pick(items, D1, "10:00"), ["next", "c"]);
});
test("놓친 일정으로 되돌아가지 않는다", () => {
  const items = [item("a", D1, "09:00"), item("b", D1, "12:00", seen), item("c", D1, "15:00")];
  assert.deepEqual(pick(items, D1, "12:30"), ["next", "c"]);
});
test("하루가 끝나면 다음 날 첫 일정", () => {
  assert.deepEqual(pick([item("c", D1, "15:00", seen), item("d", D2, "08:00")], D1, "16:00"), ["tomorrow", "d"]);
  const ends = [item("c", D1, "15:00", { end_time: "16:00" }), item("d", D2, "08:00")];
  assert.deepEqual(pick(ends, D1, "15:59"), ["now", "c"]);
  assert.deepEqual(pick(ends, D1, "16:00"), ["tomorrow", "d"]);
});
test("자정을 넘기는 마지막 일정은 그날 안에 끝나지 않는다", () => {
  assert.deepEqual(pick([item("bar", D1, "23:00", { end_time: "01:00" })], D1, "23:30"), ["now", "bar"]);
});
test("일정 없는 날은 건너뛴다", () => assert.deepEqual(pick([item("z", D3, "10:00")], D2, "10:00"), ["tomorrow", "z"]));
test("오늘은 여기까지: 오늘의 안 간 선택 일정만 접는다", () => {
  const items = [item("a", D1, "19:00"), item("opt", D1, "20:00", { is_optional: true }), item("hotel", D1, "22:00"), item("o2", D2, "09:00", { is_optional: true })];
  assert.deepEqual(pick(items, D1, "20:30"), ["now", "opt"]);
  assert.deepEqual(pick(items, D1, "20:30", true), ["now", "a"]);
  assert.deepEqual(pick(items.map((x) => (x.day_date === D1 ? { ...x, ...seen } : x)), D1, "22:30", true), ["tomorrow", "o2"]);
});
test("시간 없는 일정은 시간 있는 일정 뒤", () => {
  assert.deepEqual(pick([item("free", D1, null), item("a", D1, "09:00", seen)], D1, "10:00"), ["next", "free"]);
});
test("모든 일정이 끝나면 after", () => assert.deepEqual(pick([item("a", D1, "09:00", seen)], D2, "10:00"), ["after", null]));
test("같은 시작 시각의 가족별 일정은 함께 보여 준다", () => {
  const items = [item("family", D1, "09:05", { end_time: "09:45" }), item("parents", D1, "09:05", { end_time: "09:45" }), item("next", D1, "10:00")];
  const result = pickNowNext(items, D1, { date: D1, time: "09:10" });
  assert.equal(result.kind, "now");
  if (result.kind !== "now") throw new Error("Expected current stops");
  assert.deepEqual(result.items.map((x) => x.id), ["family", "parents"]);
  assert.equal(result.following?.id, "next");
  const stamped = pickNowNext([{ ...items[0], ...seen }, items[1], items[2]], D1, { date: D1, time: "09:10" });
  assert.equal(stamped.kind, "now");
  if (stamped.kind === "now") assert.deepEqual(stamped.items.map((x) => x.id), ["parents"]);
});
test("일본 시각 08:30 은 UTC 로 전날이어도 당일", () => {
  assert.deepEqual(toTokyo(new Date("2030-01-01T23:30:00Z")), { date: D2, time: "08:30" });
  assert.deepEqual(toTokyo(new Date("2030-01-01T15:00:00Z")), { date: D2, time: "00:00" });
});
