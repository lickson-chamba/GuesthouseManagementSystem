"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

// Shape of one row coming back from the query below
interface RoomRow {
  id: number;
  room_number: string;
  room_types: {
    name: string;
    description: string | null;
    capacity: number;
    base_price: number;
  };
}

export default function Home() {
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadRooms = async () => {
      try {
        // Temporary check: are the env values actually reaching the browser?
        console.log("URL:", process.env.NEXT_PUBLIC_SUPABASE_URL);
        console.log(
          "Key present:",
          !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
        );

        const { data, error } = await supabase
          .from("rooms")
          .select("id, room_number, room_types(name, description, capacity, base_price)")
          .eq("is_active", true)
          .order("room_number")
          .returns<RoomRow[]>();

        console.log("Result:", { data, error });

        if (error) setError(error.message);
        else setRooms(data ?? []);
      } catch (err) {
        // Network failures and thrown errors land here instead of hanging
        console.error("Load failed:", err);
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        // Always stop the loading state, whatever happened
        setLoading(false);
      }
    };

    loadRooms();
  }, []);

  if (loading) return <p className="p-6">Loading rooms...</p>;
  if (error) return <p className="p-6 text-red-600">Error: {error}</p>;

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold">Our Rooms</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {rooms.map((room) => (
          <div key={room.id} className="rounded-lg border p-4">
            <h2 className="font-semibold">
              Room {room.room_number} · {room.room_types.name}
            </h2>
            <p className="text-sm text-gray-600">{room.room_types.description}</p>
            <p className="mt-2 text-sm">Sleeps {room.room_types.capacity}</p>
            <p className="font-medium">
              R{room.room_types.base_price.toLocaleString("en-ZA")} per night
            </p>
          </div>
        ))}
      </div>
    </main>
  );
}