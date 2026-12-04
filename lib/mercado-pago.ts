import "server-only";

export function checkoutTesteConfig() {
  const publicKey = process.env.NEXT_PUBLIC_MP_TEST_PUBLIC_KEY;
  const accessToken = process.env.MP_TEST_ACCESS_TOKEN;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const local = process.env.NODE_ENV === "development" &&
    supabaseUrl === "http://127.0.0.1:54321";
  const preview = process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "checkout-mercado-pago" &&
    supabaseUrl === "https://mkkjgyumpjpukwrppxpi.supabase.co";
  const supabaseSecretKey = preview
    ? process.env.SUPABASE_PREVIEW_SECRET_KEY
    : process.env.SUPABASE_SECRET_KEY;

  if (
    (!local && !preview) ||
    !publicKey || !accessToken || !supabaseSecretKey ||
    publicKey === process.env.NEXT_PUBLIC_MP_PUBLIC_KEY ||
    accessToken === process.env.MP_ACCESS_TOKEN
  ) return null;

  return { publicKey, accessToken, supabaseSecretKey };
}
