"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

// Shape of one booking row, with its related guest and room
interface BookingRow {
  id: number;
  check_in: string;
  check_out: string;
  num_adults: number;
  num_children: number;
  total_amount: number | null;
  status: "pending" | "confirmed" | "cancelled";
  guests: { first_name: string; last_name: string; phone: string };
  booking_rooms: {
    rooms: { room_number: string; room_types: { name: string } };
  }[];
}

export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  // Login form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Bookings
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the session in sync (on load, login and logout)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCheckingSession(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  // Load upcoming bookings (RLS decides whether we actually get any rows)
  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    setError(null);
    try {
      // Local date as YYYY-MM-DD, so South African dates don't shift
      const today = new Date().toLocaleDateString("en-CA");

      const { data, error } = await supabase
        .from("bookings")
        .select(
          `id, check_in, check_out, num_adults, num_children, total_amount, status,
           guests(first_name, last_name, phone),
           booking_rooms(rooms(room_number, room_types(name)))`
        )
        .gte("check_out", today)
        .order("check_in", { ascending: true })
        .returns<BookingRow[]>();

      if (error) setError(error.message);
      else setBookings(data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    if (session) loadBookings();
    else setBookings([]);
  }, [session, loadBookings]);

  // Sign the owner out after 15 minutes without activity
  useEffect(() => {
    if (!session) return;

    const IDLE_MS = 15 * 60 * 1000;
    const events = ["mousemove", "keydown", "click", "touchstart"];

    let timer = setTimeout(() => supabase.auth.signOut(), IDLE_MS);

    // Any activity restarts the countdown
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => supabase.auth.signOut(), IDLE_MS);
    };

    events.forEach((e) => window.addEventListener(e, reset));

    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [session]);

  const login = async () => {
    setLoginError(null);
    setLoggingIn(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) setLoginError(error.message);
    setLoggingIn(false);
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const updateStatus = async (id: number, status: BookingRow["status"]) => {
    setError(null);
    // .select() returns the changed rows, so we can tell if RLS blocked it
    const { data, error } = await supabase
      .from("bookings")
      .update({ status })
      .eq("id", id)
      .select();

    if (error) setError(error.message);
    else if (!data || data.length === 0)
      setError("Update was not allowed. Are you logged in as the owner?");
    else await loadBookings();
  };

  if (checkingSession) return <p className="p-6">Loading...</p>;

  // Not logged in: show the login form
  if (!session) {
    return (
      <main className="mx-auto max-w-sm p-6">
        <h1 className="mb-4 text-2xl font-bold">Owner login</h1>
        <div className="grid gap-3">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded border p-2"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && login()}
            className="rounded border p-2"
          />
          {loginError && <p className="text-red-600">{loginError}</p>}
          <button
            onClick={login}
            disabled={loggingIn}
            className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
          >
            {loggingIn ? "Signing in..." : "Sign in"}
          </button>
        </div>
      </main>
    );
  }

  // Logged in: show the bookings list
  return (
    <main className="mx-auto max-w-4xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Upcoming bookings</h1>
        <button onClick={logout} className="rounded border px-3 py-1 text-sm">
          Sign out
        </button>
      </div>

      {error && <p className="mb-4 text-red-600">{error}</p>}
      {loadingBookings && <p>Loading bookings...</p>}

      {!loadingBookings && bookings.length === 0 && !error && (
        <p>No upcoming bookings to show.</p>
      )}

      <div className="grid gap-3">
        {bookings.map((b) => {
          const room = b.booking_rooms[0]?.rooms;
          return (
            <div
              key={b.id}
              className={`rounded-lg border p-4 ${
                b.status === "cancelled" ? "opacity-50" : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">
                    #{b.id} · {b.guests.first_name} {b.guests.last_name}
                  </p>
                  <p className="text-sm text-gray-600">{b.guests.phone}</p>
                </div>
                <span className="rounded border px-2 py-0.5 text-xs uppercase">
                  {b.status}
                </span>
              </div>

              <p className="mt-2 text-sm">
                Room {room?.room_number} ({room?.room_types.name}) ·{" "}
                {b.check_in} to {b.check_out}
              </p>
              <p className="text-sm">
                {b.num_adults} adult{b.num_adults === 1 ? "" : "s"}
                {b.num_children > 0 && `, ${b.num_children} child(ren)`} ·
                Total R{(b.total_amount ?? 0).toLocaleString("en-ZA")}
              </p>

              <div className="mt-3 flex gap-2">
                {b.status === "pending" && (
                  <button
                    onClick={() => updateStatus(b.id, "confirmed")}
                    className="rounded bg-black px-3 py-1 text-sm text-white"
                  >
                    Confirm
                  </button>
                )}
                {b.status !== "cancelled" && (
                  <button
                    onClick={() => updateStatus(b.id, "cancelled")}
                    className="rounded border px-3 py-1 text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}