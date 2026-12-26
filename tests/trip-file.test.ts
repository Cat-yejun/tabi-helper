import test from "node:test";
import assert from "node:assert/strict";
import { checkTripFile } from "../lib/trip-file.ts";
import { swapAlternative } from "../lib/trip-items.ts";

const file = (over: any = {}, item: any = {}) =>
  JSON.stringify({
    version: 1,
    trip: { import_key: "k", title: "t", start_date: "2030-01-01", end_date: "2030-01-02" },
    items: [{ day_date: "2030-01-01", place: "p", ...item }],
    ...over,
  });
const errors = (text: string) => checkTripFile(text).errors.map((e) => e.split(":")[0]);

test("올바른 파일", () => assert.deepEqual(errors(file()), []));
test("준비 목록의 마감일은 없어도 된다", () => {
  assert.deepEqual(errors(file({ checklist: [{ title: "영업시간 확인" }, { title: "충전기 챙기기", due_date: null }] })), []);
});
test("JSON 이 아니면 알려준다", () => assert.match(checkTripFile("{oops").errors[0], /JSON/));
test("문제가 있는 위치를 모두 알려준다", () => {
  assert.deepEqual(
    errors(file({ people: [1] }, { day_date: "2030-02-30", time: "9시", booking_status: "ok", links: [{ label: "x", url: "javascript:alert(1)" }] })),
    ["items[0].day_date", "items[0].time", "items[0].booking_status", "items[0].links[0].url", "people[0]"]
  );
  assert.deepEqual(errors(file({}, { day_date: "2030-01-03" })), ["items[0].day_date"]);
  assert.deepEqual(errors(file({ trip: null, items: [] })), ["trip", "items"]);
});
test("가져온 직후에는 예약 완료가 없다", () => {
  assert.equal(checkTripFile(file({}, { booking_status: "booked" })).file?.items[0].booking_status, "needed");
});
test("대안을 두 번 바꾸면 원래대로 돌아오고 예약 상태는 장소를 따라간다", () => {
  const x: any = {
    place: "원래", map_query: "q", price_text: "¥1", note: "n", links: [{ label: "l", url: "https://a" }],
    booking_status: "booked", address: null, lat: 1, lng: 2, hours_checked: true,
    alternatives: [{ name: "다른 곳" }, { name: "대안", map_query: "m" }],
  };
  const once: any = { ...x, ...swapAlternative(x, 1) };
  assert.deepEqual([once.place, once.booking_status, once.hours_checked, once.alternatives[0].name], ["대안", "none", false, "다른 곳"]);
  const twice: any = { ...once, ...swapAlternative(once, 1) };
  for (const k of ["place", "map_query", "price_text", "note", "links", "booking_status", "lat", "lng"]) assert.deepEqual(twice[k], x[k]);
  assert.equal(twice.hours_checked, false);
});
