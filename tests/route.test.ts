import test from "node:test";
import assert from "node:assert/strict";
import { phasesOf, routePins, timeLeft } from "../lib/route.ts";

const D = "2030-01-02";
const item = (id: string, time: string, lat: number | null, more = {}): any => ({
  id, day_date: D, time, place: id, sort_order: 0, visited_at: null, is_optional: false, end_time: null, category: "관광", lat, lng: lat, ...more,
});
const move = { category: "이동" };
const day = [
  item("hotel", "08:00", 1), item("go", "09:00", 2, move), item("temple", "10:00", 2),
  item("ride", "11:00", 3, move), item("lunch", "11:30", 3), item("back", "20:00", 1, move),
];
const at = (time: string, date = D) => {
  const phases = phasesOf(day, D, D, { date, time }, false);
  const { pins, path } = routePins(day, phases);
  return { phases, pins: pins.map((p) => [p.numbers.join(), p.phase]), path: path.map((p) => p.numbers[0]), left: timeLeft(day, phases, { date, time }) };
};

test("다음 일정이 이동이면 지도에서는 그 도착지가 다음", () => {
  const r = at("10:16");
  assert.equal(r.phases.get("ride"), "next");
  assert.deepEqual(r.pins, [["1,4", "later"], ["2", "now"], ["3", "next"]]);
  assert.equal(r.left, "44분");
});
test("이동하는 중에는 도착지만 다음으로 표시", () => {
  assert.deepEqual(at("11:10").pins, [["1,4", "later"], ["2", "past"], ["3", "next"]]);
});
test("호텔을 다시 들르면 순서대로 이어지고 핀은 하나", () => {
  assert.deepEqual(at("12:00").path, [1, 2, 3, 4]);
  assert.deepEqual(at("12:00").pins[0], ["1,4", "next"]);
  assert.equal(at("12:00").left, "8시간");
});
test("다른 날에는 지금과 다음이 없다", () => {
  assert.deepEqual([...at("12:00", "2030-01-03").phases.values()], Array(6).fill("past"));
  assert.deepEqual([...at("12:00", "2030-01-01").phases.values()], Array(6).fill("later"));
});
test("좌표가 없는 곳은 건너뛰고 번호는 유지", () => {
  const list = [item("a", "09:00", 1), item("b", "10:00", null), item("c", "11:00", 3)];
  const { path } = routePins(list, phasesOf(list, D, D, { date: "2030-01-01", time: "09:00" }, false));
  assert.deepEqual(path.map((p) => p.numbers[0]), [1, 3]);
});
