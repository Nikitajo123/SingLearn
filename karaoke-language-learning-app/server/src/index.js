import express from "express";
import cors from "cors";
import "dotenv/config";
import { supabase, AUDIO_BUCKET } from "./supabase.js";

const app = express();
const PORT = process.env.PORT || 3000;
const SIGNED_URL_TTL = 60 * 60; // povezava velja 1 uro

app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") ?? "*" }));
app.use(express.json());

app.get("/", (req, res) => {
  res.send("API is running");
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Vrne časovno omejeno povezavo do zvočne datoteke pesmi (zasebno vedro v Supabase Storage)
app.get("/api/audio/:songId", async (req, res) => {
  const songId = req.params.songId;
  if (!/^[a-z0-9-]+$/.test(songId)) {
    return res.status(400).json({ error: "Neveljaven id pesmi" });
  }

  const { data, error } = await supabase.storage
    .from(AUDIO_BUCKET)
    .createSignedUrl(`${songId}.mp3`, SIGNED_URL_TTL);

  if (error || !data) {
    return res.status(404).json({ error: "Zvok ni najden" });
  }
  res.json({ url: data.signedUrl, expiresIn: SIGNED_URL_TTL });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
