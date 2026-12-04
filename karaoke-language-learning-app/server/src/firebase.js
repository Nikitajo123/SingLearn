import "dotenv/config";
import { readFileSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

// Servisni račun: Firebase konzola → Project settings → Service accounts → Generate new private key
const serviceAccount = JSON.parse(
  readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT || "./serviceAccount.json", "utf8")
);

const app = initializeApp({ credential: cert(serviceAccount) });

export const db = getFirestore(app);
