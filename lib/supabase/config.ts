export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL!;

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error("Variáveis do Supabase não configuradas.");
}

if (
  process.env.NODE_ENV === "development" &&
  SUPABASE_URL !== "http://127.0.0.1:54321"
) {
  throw new Error("O desenvolvimento deve utilizar o Supabase local.");
}