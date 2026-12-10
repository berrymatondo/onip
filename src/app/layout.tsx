import type { Metadata, Viewport } from "next"
import { Geist, JetBrains_Mono, Sora } from "next/font/google"
import { Providers } from "@/components/providers"
import "./globals.css"

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] })
const sora = Sora({ variable: "--font-sora", subsets: ["latin"] })
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] })

export const metadata: Metadata = {
  title: {
    default: "ONIP · Pilotage des campagnes d’adressage",
    template: "%s · ONIP Pilotage",
  },
  description:
    "Tableau de bord de la Direction générale de l’Office national d’identification de la population (RDC) : avancement des campagnes d’adressage par zone, supervision des agents et paie (mobile money, banque, espèces).",
  manifest: "/manifest.webmanifest",
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b1b3a" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${geist.variable} ${sora.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full" cz-shortcut-listen="true">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
