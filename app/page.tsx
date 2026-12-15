import { connection } from "next/server";
import { SpeakWiseApp } from "@/components/speakwise-app";
import { DEFAULT_DISPLAY_NAME, getDisplayName } from "@/lib/display-name";

const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

export default async function Home() {
  if (STATIC_SITE) {
    // Public GitHub Pages build: never bake private configuration into the page.
    return <SpeakWiseApp displayName={DEFAULT_DISPLAY_NAME} />;
  }
  // Read the display name per request so edits to .env.local apply after a restart
  // without a rebuild.
  await connection();
  return <SpeakWiseApp displayName={getDisplayName()} />;
}
