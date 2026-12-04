import "server-only";

export function checkoutTesteConfig() {
  const publicKey = process.env.NEXT_PUBLIC_MP_TEST_PUBLIC_KEY;
  const accessToken = process.env.MP_TEST_ACCESS_TOKEN;

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !publicKey || !accessToken ||
    publicKey === process.env.NEXT_PUBLIC_MP_PUBLIC_KEY ||
    accessToken === process.env.MP_ACCESS_TOKEN
  ) return null;

  return { publicKey, accessToken };
}
