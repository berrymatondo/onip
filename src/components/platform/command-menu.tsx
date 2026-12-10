"use client"

import { useRouter } from "next/navigation"
import { BookOpen, Settings, ShieldCheck, FileDown, Flag, History, LayoutDashboard, Map as MapIcon, MapPin, Network, Scale, UserRound, Users, UsersRound, Wallet } from "lucide-react"
import { useScope, agentName, isDirection, isTerrain } from "@/lib/scope"
import { FONCTIONS, ZONE_STATUT } from "@/lib/referentiels"
import {
  Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command"

export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter()
  const { user, campagnes, zones, agents } = useScope()
  const staff = !isTerrain(user.role)
  const go = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }
  const pages = [
    { href: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard, show: true },
    { href: "/campagnes", label: "Campagnes d’adressage", icon: Flag, show: staff },
    { href: "/zones", label: "Zones & avancement", icon: MapIcon, show: true },
    { href: "/registre", label: "Registre des agents", icon: Users, show: staff },
    { href: "/agents", label: user.role === "chef_equipe" ? "Mon équipe" : "Agents en campagne", icon: Users, show: staff || user.role === "chef_equipe" },
    { href: "/formulaires", label: "Recensement des ménages", icon: FileDown, show: user.role !== "dg" && user.role !== "dgaf" },
    { href: "/budget", label: "Suivi budgétaire", icon: Wallet, show: staff },
    { href: "/groupes", label: "Groupes & équipes", icon: UsersRound, show: staff },
    { href: "/ma-fiche", label: "Ma fiche agent", icon: UserRound, show: !staff },
    { href: "/paie", label: "Paie & paiements", icon: Wallet, show: true },
    { href: "/baremes", label: "Catégories & barèmes", icon: Scale, show: isDirection(user.role) },
    { href: "/exports", label: "Exports & rapports", icon: FileDown, show: staff },
    { href: "/interoperabilite", label: "Interopérabilité", icon: Network, show: isDirection(user.role) },
    { href: "/journal", label: "Journal d’activité", icon: History, show: isDirection(user.role) },
    { href: "/parametres", label: "Paramètres (taux de change, devise)", icon: Settings, show: isDirection(user.role) },
    { href: "/audit", label: "Journal d’audit", icon: ShieldCheck, show: isDirection(user.role) },
    { href: "/documentation", label: "Documentation", icon: BookOpen, show: true },
  ].filter((p) => p.show)

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Recherche" description="Rechercher un agent, une campagne ou une zone">
      <Command>
        <CommandInput placeholder="Nom, matricule, téléphone, campagne, quartier…" />
        <CommandList>
          <CommandEmpty>Aucun résultat dans votre périmètre.</CommandEmpty>
          {staff && (
            <CommandGroup heading={`Campagnes (${campagnes.length})`}>
              {campagnes.map((c) => (
                <CommandItem key={c.id} value={`${c.code} ${c.nom} ${c.province} ${c.entite}`} onSelect={() => go(`/campagnes/${c.id}`)}>
                  <Flag className="text-brand-azure" />
                  <span className="font-mono text-xs font-semibold">{c.code}</span>
                  <span className="truncate">{c.nom}</span>
                  <span className="ml-auto text-[10px] text-muted-foreground">{c.province}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {staff && (
            <CommandGroup heading={`Agents (${agents.length})`}>
              {agents.slice(0, 400).map((a) => (
                <CommandItem key={a.id} value={`${a.matricule} ${agentName(a)} ${a.telephone} ${a.id}`} onSelect={() => go(`/agents/${a.id}`)}>
                  <UserRound className="text-brand-azure" />
                  <span className="truncate">{agentName(a)}</span>
                  <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                    {a.matricule} · {FONCTIONS[a.fonction].short}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading={`Zones (${zones.length})`}>
            {zones.map((z) => (
              <CommandItem key={z.id} value={`${z.nom} ${campagnes.find((c) => c.id === z.campagneId)?.nom ?? ""} zone`} onSelect={() => go(staff ? `/campagnes/${z.campagneId}?zone=${z.id}` : "/zones")}>
                <MapPin className="text-brand-azure" />
                <span className="truncate">{z.nom}</span>
                <span className="ml-auto text-[10px] text-muted-foreground">
                  {campagnes.find((c) => c.id === z.campagneId)?.nom} · {ZONE_STATUT[z.statut].short}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Navigation">
            {pages.map((p) => (
              <CommandItem key={p.href} value={p.label} onSelect={() => go(p.href)}>
                <p.icon />
                {p.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
