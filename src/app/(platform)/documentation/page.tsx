import type { Metadata } from "next"
import { Suspense } from "react"
import View from "./view"

export const metadata: Metadata = { title: "Documentation" }

// Écran rendu côté client, comme le reste de la plateforme (profil lu dans le navigateur).
export const instant = false

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  )
}
