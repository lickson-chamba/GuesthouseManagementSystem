"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

// Shape of one row returned by the available_rooms function
interface AvailableRoom {
  id: number;
  room_number: string;
  name: string;
  description: string | null;
  capacity: number;
  base_price: number;
}

export default function Home() {
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [rooms, setRooms] = useState<AvailableRoom[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchRooms = async () => {
    setError(null);

    // Basic validation before we hit the database
    if (!checkIn || !checkOut) {
      setError("Please choose both dates.");
      return;
    }
    if (checkOut <= checkIn) {
      setError("Check-out must be after check-in.");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .rpc("available_rooms", {
          p_check_in: checkIn,
          p_check_out: checkOut,
        })
        .returns<AvailableRoom[]>();

      if (error) setError(error.message);
      else {
        setRooms(data ?? []);
        setSearched(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold">Book a Room</h1>

      <div className="mb-6 flex flex-wrap items-end gap-4">
        <label className="flex flex-col text-sm">
          Check-in
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="rounded border p-2"
          />
        </label>
        <label className="flex flex-col text-sm">
          Check-out
          <input
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="rounded border p-2"
          />
        </label>
        <button
          onClick={searchRooms}
          disabled={loading}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {loading ? "Searching..." : "Check availability"}
        </button>
      </div>

      {error && <p className="mb-4 text-red-600">{error}</p>}

      {searched && rooms.length === 0 && !error && (
        <p>No rooms available for those dates.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {rooms.map((room) => (
          <div key={room.id} className="rounded-lg border p-4">
            <h2 className="font-semibold">
              Room {room.room_number} · {room.name}
            </h2>
            <p className="text-sm text-gray-600">{room.description}</p>
            <p className="mt-2 text-sm">Sleeps {room.capacity}</p>
            <p className="font-medium">
              R{room.base_price.toLocaleString("en-ZA")} per night
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}