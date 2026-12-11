"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface AvailableRoom {
  id: number;
  room_number: string;
  name: string;
  description: string | null;
  capacity: number;
  base_price: number;
}

export default function Home() {
  // Search state
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [rooms, setRooms] = useState<AvailableRoom[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Booking form state
  const [selectedRoom, setSelectedRoom] = useState<AvailableRoom | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [bookingRef, setBookingRef] = useState<number | null>(null);

  // Number of nights between the two chosen dates
  const nights =
    checkIn && checkOut
      ? Math.round(
          (new Date(checkOut).getTime() - new Date(checkIn).getTime()) /
            86400000
        )
      : 0;

  // Fetches availability only. Does NOT touch the booking form.
const fetchRooms = async () => {
  const { data, error } = await supabase.rpc("available_rooms", {
    p_check_in: checkIn,
    p_check_out: checkOut,
  });

  if (error) {
    setError(error.message);
    return;
  }
  // The client has no generated types, so tell TypeScript the shape here
  setRooms((data ?? []) as AvailableRoom[]);
  setSearched(true);
};

// Runs when the guest clicks "Check availability"
const searchRooms = async () => {
  setError(null);
  setSelectedRoom(null);
  setFormError(null);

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
    await fetchRooms();
  } catch (err) {
    setError(err instanceof Error ? err.message : "Something went wrong.");
  } finally {
    setLoading(false);
  }
};

  const submitBooking = async () => {
    if (!selectedRoom) return;
    setFormError(null);
    setSubmitting(true);

    try {
      const { data, error } = await supabase.rpc("create_booking", {
        p_room_id: selectedRoom.id,
        p_check_in: checkIn,
        p_check_out: checkOut,
        p_first_name: firstName,
        p_last_name: lastName,
        p_phone: phone,
        p_email: email,
        p_num_adults: adults,
        p_num_children: children,
      });

      if (error) {
        setFormError(error.message);
        // If the room was taken in the meantime, refresh what's available
        await fetchRooms();
        return;
      }

      // Success: show the reference and reset the form
      setBookingRef(data as number);
      setSelectedRoom(null);
      setFirstName("");
      setLastName("");
      setPhone("");
      setEmail("");
      setAdults(1);
      setChildren(0);
      await fetchRooms();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 text-2xl font-bold">Book a Room</h1>

      {/* Date search */}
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
          onClick={() => {
            setBookingRef(null);
            searchRooms();
          }}
          disabled={loading}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {loading ? "Searching..." : "Check availability"}
        </button>
      </div>

      {error && <p className="mb-4 text-red-600">{error}</p>}

      {bookingRef && (
        <div className="mb-6 rounded-lg border border-green-600 p-4">
          <p className="font-semibold">Booking request received!</p>
          <p className="text-sm">
            Your reference is <strong>#{bookingRef}</strong>. The guesthouse
            will contact you to confirm.
          </p>
        </div>
      )}

      {searched && rooms.length === 0 && !error && (
        <p>No rooms available for those dates.</p>
      )}

      {/* Available rooms */}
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
            <button
              onClick={() => {
                setSelectedRoom(room);
                setFormError(null);
                setBookingRef(null);
              }}
              className="mt-3 rounded border px-3 py-1 text-sm"
            >
              Book this room
            </button>
          </div>
        ))}
      </div>

      {/* Booking form */}
      {selectedRoom && (
        <div className="mt-8 rounded-lg border p-4">
          <h2 className="mb-1 text-lg font-semibold">
            Room {selectedRoom.room_number} · {selectedRoom.name}
          </h2>
          <p className="mb-4 text-sm text-gray-600">
            {checkIn} to {checkOut} · {nights} night{nights === 1 ? "" : "s"} ·
            Estimated total R
            {(selectedRoom.base_price * nights).toLocaleString("en-ZA")}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="First name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="rounded border p-2"
            />
            <input
              placeholder="Last name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="rounded border p-2"
            />
            <input
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rounded border p-2"
            />
            <input
              placeholder="Email (optional)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded border p-2"
            />
            <label className="flex flex-col text-sm">
              Adults
              <input
                type="number"
                min={1}
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="rounded border p-2"
              />
            </label>
            <label className="flex flex-col text-sm">
              Children
              <input
                type="number"
                min={0}
                value={children}
                onChange={(e) => setChildren(Number(e.target.value))}
                className="rounded border p-2"
              />
            </label>
          </div>

          {formError && <p className="mt-3 text-red-600">{formError}</p>}

          <button
            onClick={submitBooking}
            disabled={submitting}
            className="mt-4 rounded bg-black px-4 py-2 text-white disabled:opacity-50"
          >
            {submitting ? "Sending..." : "Request booking"}
          </button>
          <p className="mt-2 text-xs text-gray-500">
            Pay at the desk when you arrive.
          </p>
        </div>
      )}
    </main>
  );
}