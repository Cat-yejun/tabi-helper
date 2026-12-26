"use client";

import { useTrip } from "@/components/TripProvider";

export default function TripPicker() {
  const { trips, trip, selectTrip } = useTrip();
  if (!trips.length) return null;
  return (
    <label className="block text-sm">
      <span className="text-muted">현재 여행</span>
      <select className="field mt-1" value={trip?.id ?? ""} onChange={(e) => selectTrip(e.target.value)}>
        {trips.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
      </select>
    </label>
  );
}
