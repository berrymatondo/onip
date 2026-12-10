"use client"

import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import { ArrowUpRight, Check } from "lucide-react"
import { useOnip } from "@/lib/store"
import { ROLES, USERS } from "@/lib/referentiels"
import type { Role } from "@/lib/types"
import { cn } from "@/lib/utils"

const PERSONAS: { id: string; role: Role; points: string[]; tone: string }[] = [
  { id: "u-dg", role: "dg", tone: "from-brand-navy to-[#0a3a9e]", points: ["Vue nationale et suivi budgétaire", "Approbation des montants des lots", "Rapports pour le comité directeur"] },
  { id: "u-dga", role: "dga", tone: "from-brand-azure to-[#0a53b8]", points: ["Création des campagnes par commune", "Registre central et affectations", "Suivi des opérations de terrain"] },
  { id: "u-dgaf", role: "dgaf", tone: "from-emerald-600 to-emerald-800", points: ["Validation des lots de paie", "Budgets, barèmes et taux CDF/USD", "Confirmation des paiements et audit"] },
  { id: "u-sup1", role: "superviseur", tone: "from-cyan-600 to-teal-700", points: ["Statut des zones (préparation → terminée)", "Affectation des agents du registre", "Attestation de fin des travaux"] },
  { id: "u-ag2", role: "chef_equipe", tone: "from-orange-500 to-amber-700", points: ["Validation des fiches de recensement", "Fiches de présence de l’équipe", "Avancement de ses zones"] },
  { id: "u-ag1", role: "agent", tone: "from-amber-500 to-orange-600", points: ["Recensement dans l’app ou sur papier scanné", "Mes zones, même hors connexion", "Historique de mes paiements"] },
]

export function PersonaGrid() {
  const router = useRouter()
  const setUser = useOnip((s) => s.setUser)
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {PERSONAS.map((p, i) => {
        const u = USERS.find((x) => x.id === p.id)!
        return (
          <motion.button
            key={p.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.07 }}
            onClick={() => {
              setUser(u.id)
              router.push("/tableau-de-bord")
            }}
            className="group relative flex flex-col overflow-hidden rounded-3xl border bg-card p-6 text-left transition-all hover:-translate-y-1 hover:shadow-2xl"
          >
            <div className={cn("absolute inset-x-0 top-0 h-28 bg-gradient-to-br opacity-95", p.tone)} />
            <div className="absolute inset-x-0 top-0 h-28 bg-contours opacity-70" />
            <div className="relative flex items-start justify-between">
              <span className="grid size-14 place-items-center rounded-2xl bg-white font-heading text-lg font-bold text-brand-navy shadow-lg">{u.initiales}</span>
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase backdrop-blur">{ROLES[p.role].short}</span>
            </div>
            <div className="relative mt-8">
              <div className="text-[11px] font-semibold tracking-wider text-brand-azure uppercase">{ROLES[p.role].label}</div>
              <div className="font-heading text-lg font-semibold">{u.nom}</div>
              <p className="mt-1 text-xs text-muted-foreground">{ROLES[p.role].description}</p>
            </div>
            <ul className="relative mt-4 flex-1 space-y-1.5">
              {p.points.map((x) => (
                <li key={x} className="flex gap-2 text-xs">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-brand-azure" /> {x}
                </li>
              ))}
            </ul>
            <div className="relative mt-5 flex items-center justify-between border-t pt-4 text-sm font-semibold">
              Entrer avec ce profil
              <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-azure" />
            </div>
          </motion.button>
        )
      })}
    </div>
  )
}
