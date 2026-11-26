import type { Metadata } from "next"
import { Suspense } from "react"
import View from "./view"

export const metadata: Metadata = { title: "Catégories & barèmes" }

// Données de démonstration lues dans le navigateur (aucune base de données) : écran rendu côté client.
export const instant = false

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  )
}
