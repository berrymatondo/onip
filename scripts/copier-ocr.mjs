/**
 * Copie le moteur OCR (Tesseract.js) et le modèle de langue française dans public/ocr/,
 * pour que l’application les serve elle-même : aucun CDN externe, fonctionnement hors connexion.
 * Lancé automatiquement après `npm install` (postinstall) et avant `dev` / `build`.
 */
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const racine = join(dirname(fileURLToPath(import.meta.url)), "..")
const nm = join(racine, "node_modules")
const dest = join(racine, "public", "ocr")

const fichiers = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  // Variantes LSTM du moteur WebAssembly : le worker choisit selon le navigateur (SIMD ou non).
  ["tesseract.js-core/tesseract-core-lstm.wasm.js", "core/tesseract-core-lstm.wasm.js"],
  ["tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "core/tesseract-core-simd-lstm.wasm.js"],
  ["tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "core/tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz", "lang/fra.traineddata.gz"],
]

let copies = 0
for (const [src, cible] of fichiers) {
  const de = join(nm, src)
  const vers = join(dest, cible)
  if (!existsSync(de)) {
    console.warn(`[ocr] introuvable : ${src} (lancez npm install)`)
    continue
  }
  if (existsSync(vers) && statSync(vers).size === statSync(de).size) continue
  mkdirSync(dirname(vers), { recursive: true })
  copyFileSync(de, vers)
  copies++
}
if (copies) console.log(`[ocr] ${copies} fichier(s) copié(s) dans public/ocr`)
