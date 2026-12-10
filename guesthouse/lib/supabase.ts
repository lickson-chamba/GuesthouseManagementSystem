import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      // Login ends when the tab/browser is closed.
      // On the server there is no window, so the default is used there.
      storage:
        typeof window !== "undefined" ? window.sessionStorage : undefined,
    },
  }
);