"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

// Change this to the property's name
const PROPERTY_NAME = "Your Guesthouse";

interface AvailableRoom {
  id: number;
  room_number: string;
  name: string;
  description: string | null;
  capacity: number;
  base_price: number;
}

// Shared styles, so the whole page stays consistent
const labelClass = "mb-1 block text-xs font-medium text-slate-600";
const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";
const primaryButton =
  "rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-teal-800 disabled:opacity-50";

// "2026-12-18" -> "Fri, 18 Dec"
const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-ZA", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const formatRand = (amount: number) => `R${amount.toLocaleString("en-ZA")}`;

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

  // Used to scroll the booking form into view when a room is chosen
  const formRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedRoom) {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedRoom]);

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
    <main className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-4xl px-5 py-12 sm:py-16">
        {/* Header */}
        <header className="mb-10">
          <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
            {PROPERTY_NAME}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Book your stay
          </h1>
          <p className="mt-2 text-slate-600">
            Choose your dates to see available rooms. Pay at the desk when you
            arrive.
          </p>
        </header>

        {/* Date search */}
        <section className="rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[10rem] flex-1">
              <label className={labelClass} htmlFor="check-in">
                Check-in
              </label>
              <input
                id="check-in"
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="min-w-[10rem] flex-1">
              <label className={labelClass} htmlFor="check-out">
                Check-out
              </label>
              <input
                id="check-out"
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className={inputClass}
              />
            </div>
            <button
              onClick={() => {
                setBookingRef(null);
                searchRooms();
              }}
              disabled={loading}
              className={primaryButton}
            >
              {loading ? "Searching..." : "Check availability"}
            </button>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}
        </section>

        {/* Booking confirmation */}
        {bookingRef && (
          <div className="mt-6 rounded-2xl border border-teal-200 bg-teal-50 p-5">
            <p className="font-semibold text-teal-900">
              ✓ Booking request received
            </p>
            <p className="mt-1 text-sm text-teal-900/80">
              Your reference is <strong>#{bookingRef}</strong>. We will contact
              you to confirm your stay.
            </p>
          </div>
        )}

        {/* Results */}
        {searched && !error && (
          <section className="mt-10">
            {rooms.length === 0 ? (
              <p className="text-slate-600">
                No rooms are available for those dates. Try different dates.
              </p>
            ) : (
              <>
                <h2 className="mb-4 text-lg font-semibold">
                  {rooms.length} room{rooms.length === 1 ? "" : "s"} available
                  <span className="font-normal text-slate-500">
                    {" "}
                    · {formatDate(checkIn)} to {formatDate(checkOut)} · {nights}{" "}
                    night{nights === 1 ? "" : "s"}
                  </span>
                </h2>

                <div className="grid gap-5 sm:grid-cols-2">
                  {rooms.map((room) => {
                    const isSelected = selectedRoom?.id === room.id;
                    return (
                      <article
                        key={room.id}
                        className={`overflow-hidden rounded-2xl border bg-white transition ${
                          isSelected
                            ? "border-teal-700 ring-1 ring-teal-700"
                            : "border-slate-200 hover:shadow-md"
                        }`}
                      >
                        {/* Photo placeholder: swap for a real image later */}
                        <div className="flex h-28 items-end bg-gradient-to-br from-teal-50 to-slate-100 p-4">
                          <span className="text-xs font-medium uppercase tracking-widest text-teal-700">
                            Room {room.room_number}
                          </span>
                        </div>

                        <div className="p-5">
                          <h3 className="text-lg font-semibold">{room.name}</h3>
                          <p className="mt-1 min-h-[2.5rem] text-sm text-slate-600">
                            {room.description}
                          </p>
                          <p className="mt-3 text-sm text-slate-500">
                            Sleeps {room.capacity}
                          </p>

                          <div className="mt-4 flex items-end justify-between">
                            <p>
                              <span className="text-xl font-semibold">
                                {formatRand(room.base_price)}
                              </span>
                              <span className="text-sm text-slate-500">
                                {" "}
                                / night
                              </span>
                            </p>
                            <button
                              onClick={() => {
                                setSelectedRoom(room);
                                setFormError(null);
                                setBookingRef(null);
                              }}
                              className={
                                isSelected
                                  ? "rounded-lg border border-teal-700 px-4 py-2 text-sm font-medium text-teal-700"
                                  : primaryButton
                              }
                            >
                              {isSelected ? "Selected" : "Select room"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* Booking form */}
        {selectedRoom && (
          <section
            ref={formRef}
            className="mt-10 scroll-mt-6 rounded-2xl border border-slate-200 p-6 shadow-sm"
          >
            <h2 className="text-xl font-semibold">Your details</h2>

            {/* Summary of the choice */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 text-sm">
              <div>
                <p className="font-medium">
                  Room {selectedRoom.room_number} · {selectedRoom.name}
                </p>
                <p className="text-slate-600">
                  {formatDate(checkIn)} to {formatDate(checkOut)} · {nights}{" "}
                  night{nights === 1 ? "" : "s"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Estimated total</p>
                <p className="text-lg font-semibold">
                  {formatRand(selectedRoom.base_price * nights)}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="first-name">
                  First name
                </label>
                <input
                  id="first-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="last-name">
                  Last name
                </label>
                <input
                  id="last-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="phone">
                  Phone number
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="email">
                  Email (optional)
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="adults">
                  Adults
                </label>
                <input
                  id="adults"
                  type="number"
                  min={1}
                  value={adults}
                  onChange={(e) => setAdults(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="children">
                  Children
                </label>
                <input
                  id="children"
                  type="number"
                  min={0}
                  value={children}
                  onChange={(e) => setChildren(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            </div>

            {formError && (
              <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {formError}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                onClick={submitBooking}
                disabled={submitting}
                className={primaryButton}
              >
                {submitting ? "Sending..." : "Request booking"}
              </button>
              <p className="text-xs text-slate-500">
                No payment now. You pay at the desk when you arrive.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}