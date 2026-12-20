/** Public site URL used in emails and links. */
export function appUrl(): string {
  return (process.env.APP_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
}
