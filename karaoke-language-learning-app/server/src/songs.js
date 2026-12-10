/**
 * Uvoz pesmi: client/src/data/songs.ts → Firestore (zbirka "songs")
 *             client/src/assets/audio/*.mp3 → Supabase Storage (zasebno vedro "songs")
 *
 * Zagon:  npm run song-database
 * Skripta je idempotentna – ponoven zagon posodobi obstoječe pesmi.
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./firebase.js";
import { supabase, AUDIO_BUCKET } from "./supabase.js";
import { songs } from "../../client/src/data/songs.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = path.resolve(__dirname, "../../client/src/assets/audio");

// Pesmi v songs.ts nimajo vse audioUrl, zato je preslikava id → datoteka tukaj.
const AUDIO_FILES = {
  "despacito": "despacito.mp3",
  "die-with-a-smile": "die-with-a-smile.mp3",
  "happy-pharrell-williams": "happy.mp3",
  "try-everything": "tryEverything.mp3",
  "hall-of-fame": "hallOfFame.mp3",
  // javna domena (posnetke je izbral član 3; preveri licenco posnetka, ne le pesmi)
  "scarborough-fair": "scarborough-fair.mp3",
  "shenandoah": "shenandoah.mp3",
  "a-la-claire-fontaine": "a-la-claire-fontaine.mp3",
  "die-gedanken-sind-frei": "die-gedanken-sind-frei.mp3",
  "ode-an-die-freude": "ode-an-die-freude.mp3",
  "santa-lucia": "santa-lucia.mp3",
  "the-water-is-wide": "the-water-is-wide.mp3", // posnetek Karla Bonoff: pravice potrdi član 3
};

async function uploadAudio(songId) {
  const file = AUDIO_FILES[songId];
  if (!file) return null;

  const body = await readFile(path.join(AUDIO_DIR, file));
  const key = `${songId}.mp3`;
  const { error } = await supabase.storage
    .from(AUDIO_BUCKET)
    .upload(key, body, { contentType: "audio/mpeg", upsert: true });
  if (error) throw new Error(`Nalaganje ${file} ni uspelo: ${error.message}`);
  return key;
}

async function main() {
  console.log(`Uvažam ${songs.length} pesmi ...`);
  const batch = db.batch();

  for (const song of songs) {
    const audioKey = await uploadAudio(song.id);
    const { audioUrl, ...rest } = song; // lokalna pot ni več potrebna

    batch.set(db.collection("songs").doc(song.id), {
      ...rest,
      level: song.level ?? null,       // raven CEFR (A2–B2) dodelita člana 2 in 3
      lyricsLicense: song.lyricsLicense ?? null,
      lyricsSource: song.lyricsSource ?? null,
      audioKey,
      updatedAt: new Date(),
    });

    console.log(`  ✓ ${song.id}${audioKey ? `  (zvok: ${audioKey})` : "  (brez zvoka)"}`);
  }

  await batch.commit();
  console.log("Uvoz končan.");
}

main().catch(err => {
  console.error("Napaka pri uvozu:", err.message);
  process.exit(1);
});
