"use client"

import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { motion } from "motion/react"
import {
  Bell, BookOpen, Check, ChevronsUpDown, FileDown, History, LayoutDashboard, LogOut, Map as MapIcon, Menu, Moon, Network, PanelLeftClose, PanelLeftOpen,
  RotateCcw, Scale, Search, Sun, Settings, ShieldCheck, Coins, UserRound, Users, UsersRound, Wallet, Flag, BookUser, PiggyBank, ClipboardPen, Wifi, WifiOff, SignalLow, RefreshCw, CloudUpload,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useCurrentUser, useHydrated, useOnip } from "@/lib/store"
import { lotAttend } from "@/lib/scope"
import { useReseau } from "@/lib/offline"
import { Switch } from "@/components/ui/switch"
import { ROLES, USERS } from "@/lib/referentiels"
import type { Role } from "@/lib/types"
import { fromNow } from "@/lib/format"
import { Logo, LogoMark } from "@/components/brand/logo"
import { PoweredBy } from "@/components/brand/powered-by"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Skeleton } from "@/components/ui/skeleton"
import { CommandMenu } from "./command-menu"
import { DEVISES, type Devise } from "@/lib/devise"
import { can } from "@/lib/scope"

type NavItem = { href: string; label: string; icon: React.ElementType; roles?: Role[]; badge?: "lots" | "formulaires"; agentLabel?: string }

const STAFF: Role[] = ["dg", "dga", "dgaf", "superviseur"]
const DIRECTION: Role[] = ["dg", "dga", "dgaf"]
const TERRAIN: Role[] = ["chef_equipe", "agent"]

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Pilotage",
    items: [
      { href: "/tableau-de-bord", label: "Tableau de bord", icon: LayoutDashboard },
      { href: "/campagnes", label: "Campagnes", icon: Flag, roles: STAFF },
      { href: "/zones", label: "Zones & avancement", icon: MapIcon, agentLabel: "Mes zones" },
      { href: "/formulaires", label: "Recensement", icon: ClipboardPen, badge: "formulaires", roles: ["dga", "superviseur", "chef_equipe", "agent"] },
    ],
  },
  {
    group: "Ressources humaines",
    items: [
      { href: "/registre", label: "Registre des agents", icon: BookUser, roles: STAFF },
      { href: "/agents", label: "Agents en campagne", icon: Users, roles: [...STAFF, "chef_equipe"], agentLabel: "Mon équipe" },
      { href: "/groupes", label: "Groupes & équipes", icon: UsersRound, roles: STAFF },
      { href: "/ma-fiche", label: "Ma fiche agent", icon: UserRound, roles: TERRAIN },
    ],
  },
  {
    group: "Paie",
    items: [
      { href: "/budget", label: "Suivi budgétaire", icon: PiggyBank, roles: STAFF },
      { href: "/paie", label: "Paie & paiements", icon: Wallet, badge: "lots", agentLabel: "Mes paiements" },
      { href: "/baremes", label: "Catégories & barèmes", icon: Scale, roles: DIRECTION },
    ],
  },
  {
    group: "Données",
    items: [
      { href: "/exports", label: "Exports & rapports", icon: FileDown, roles: STAFF },
      { href: "/interoperabilite", label: "Interopérabilité", icon: Network, roles: DIRECTION },
      { href: "/journal", label: "Journal d’activité", icon: History, roles: DIRECTION },
    ],
  },
  {
    group: "Administration",
    items: [
      { href: "/parametres", label: "Paramètres", icon: Settings, roles: DIRECTION },
      { href: "/audit", label: "Journal d’audit", icon: ShieldCheck, roles: DIRECTION },
    ],
  },
  {
    group: "Aide",
    items: [{ href: "/documentation", label: "Documentation", icon: BookOpen }],
  },
]

/** Compteurs affichés sur les liens « Paie » (lots à traiter) et « Recensement » (fiches à valider). */
function useNavBadges() {
  const user = useCurrentUser()
  const lots = useOnip((s) => s.lots)
  const groupes = useOnip((s) => s.groupes)
  const agents = useOnip((s) => s.agents)
  const formulaires = useOnip((s) => s.formulaires)
  const pending = useMemo(() => {
    const mine = user.role === "superviseur" ? new Set(groupes.filter((g) => g.superviseurId === user.id).map((g) => g.campagneId)) : null
    return lots.filter((l) => (!mine || mine.has(l.campagneId)) && lotAttend(user, l)).length
  }, [lots, groupes, user])
  const aValider = useMemo(() => {
    if (user.role !== "chef_equipe") return 0
    const g = agents.find((a) => a.id === user.agentId)?.groupeId
    return formulaires.filter((f) => f.groupeId === g && f.statut === "a_valider").length
  }, [formulaires, agents, user])
  return (b?: NavItem["badge"]) => (b === "lots" ? pending : b === "formulaires" ? aValider : 0)
}

const ALL_ITEMS = NAV.flatMap((g) => g.items)

/** Raccourcis de la barre de navigation basse (téléphone), par profil. */
const BOTTOM: Record<Role, string[]> = {
  dg: ["/tableau-de-bord", "/campagnes", "/paie", "/budget"],
  dga: ["/tableau-de-bord", "/campagnes", "/formulaires", "/paie"],
  dgaf: ["/tableau-de-bord", "/budget", "/paie", "/campagnes"],
  superviseur: ["/tableau-de-bord", "/zones", "/formulaires", "/paie"],
  chef_equipe: ["/tableau-de-bord", "/formulaires", "/agents", "/paie"],
  agent: ["/tableau-de-bord", "/formulaires", "/zones", "/paie"],
}
const COURT: Record<string, string> = {
  "/tableau-de-bord": "Accueil", "/campagnes": "Campagnes", "/zones": "Zones", "/formulaires": "Recenser",
  "/agents": "Équipe", "/paie": "Paie", "/budget": "Budget",
}

function BottomNav({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname()
  const user = useCurrentUser()
  const badgeOf = useNavBadges()
  const items = BOTTOM[user.role].map((h) => ALL_ITEMS.find((i) => i.href === h)).filter((i): i is NavItem => !!i && (!i.roles || i.roles.includes(user.role)))
  const menuActive = !items.some((i) => pathname === i.href || pathname.startsWith(i.href + "/"))
  return (
    <nav
      aria-label="Navigation principale"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, icon: Icon, badge }) => {
          const active = pathname === href || pathname.startsWith(href + "/")
          const n = badgeOf(badge)
          return (
            <Link key={href} href={href} className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition-colors", active ? "text-brand-navy dark:text-sky-200" : "text-muted-foreground")}>
              {active && <span className="absolute top-0 h-[3px] w-8 rounded-b bg-brand-gold" />}
              <span className="relative">
                <Icon className="size-5" />
                {n > 0 && <span className="absolute -top-1.5 -right-2.5 grid min-w-4 place-items-center rounded-full bg-brand-red px-1 font-mono text-[9px] font-bold text-white">{n}</span>}
              </span>
              {COURT[href]}
            </Link>
          )
        })}
        <button onClick={onMenu} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium", menuActive ? "text-brand-navy dark:text-sky-200" : "text-muted-foreground")}>
          <Menu className="size-5" />
          Menu
        </button>
      </div>
    </nav>
  )
}

function Sidebar({ onNavigate, collapsed = false, onToggle }: { onNavigate?: () => void; collapsed?: boolean; onToggle?: () => void }) {
  const pathname = usePathname()
  const user = useCurrentUser()
  const badgeOf = useNavBadges()

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground">
      <div className="pointer-events-none absolute inset-0 bg-contours opacity-60 mask-fade-b" />
      <div className="pointer-events-none absolute -top-24 -left-24 size-72 rounded-full bg-brand-azure/25 blur-3xl" />
      <div className="flag-stripe relative h-1 w-full" />
      <div className={cn("relative pt-5 pb-6", collapsed ? "flex justify-center px-2" : "px-5")}>
        <Link href="/" onClick={onNavigate} aria-label="Accueil ONIP">
          {collapsed ? <LogoMark tile /> : <Logo tone="light" />}
        </Link>
      </div>
      <nav className={cn("relative flex-1 space-y-6 overflow-y-auto scrollbar-none", collapsed ? "px-2" : "px-3")}>
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.roles || i.roles.includes(user.role))
          if (!items.length) return null
          return (
            <div key={g.group}>
              {collapsed ? (
                <div className="mx-auto mb-2 h-px w-6 bg-white/15" aria-hidden />
              ) : (
                <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">{g.group}</div>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const label = (user.role === "agent" || user.role === "chef_equipe") && item.agentLabel ? item.agentLabel : item.label
                  const active = pathname === item.href || pathname.startsWith(item.href + "/")
                  const badge = badgeOf(item.badge)
                  const link = (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      aria-label={collapsed ? label : undefined}
                      className={cn(
                        "group relative flex items-center rounded-xl py-2 text-sm font-medium transition-colors",
                        collapsed ? "justify-center px-0" : "gap-3 px-3",
                        active ? "text-white" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-0 rounded-xl bg-gradient-to-r from-white/12 to-white/4 ring-1 ring-white/10"
                          transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                        />
                      )}
                      {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r bg-brand-gold" />}
                      <item.icon className={cn("relative", collapsed ? "size-4.5" : "size-4", active ? "text-sky-300" : "opacity-70")} />
                      {!collapsed && <span className="relative">{label}</span>}
                      {badge > 0 &&
                        (collapsed ? (
                          <span className="absolute top-0.5 right-1.5 grid min-w-4 place-items-center rounded-full bg-brand-gold px-1 font-mono text-[9px] font-bold text-brand-deep">{badge}</span>
                        ) : (
                          <span className="relative ml-auto rounded-full bg-brand-gold px-1.5 py-px font-mono text-[10px] font-bold text-brand-deep">{badge}</span>
                        ))}
                    </Link>
                  )
                  if (!collapsed) return link
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">
                        {label}
                        {badge ? ` · ${badge}` : ""}
                      </TooltipContent>
                    </Tooltip>
                  )
                })}
              </div>
            </div>
          )
        })}
      </nav>
      {!collapsed && (
        <div className="relative m-3 rounded-2xl border border-white/8 bg-white/4 p-3">
          <div className="flex items-center gap-2 text-[11px] text-white/60">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
            Environnement de démonstration
          </div>
          <p className="mt-1 text-[11px] leading-snug text-white/40">Données fictives conservées dans le navigateur ; fonctionne hors connexion, synchronisation au retour du réseau.</p>
        </div>
      )}
      {onToggle && (
        <div className={cn("relative border-t border-white/8 p-2", collapsed && "flex justify-center")}>
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Déplier le menu" : "Réduire le menu"}
            className={cn(
              "flex items-center gap-3 rounded-xl py-2 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-white",
              collapsed ? "justify-center px-2.5" : "w-full px-3"
            )}
          >
            {collapsed ? <PanelLeftOpen className="size-4.5" /> : <PanelLeftClose className="size-4" />}
            {!collapsed && (
              <>
                Réduire le menu
                <kbd className="ml-auto rounded border border-white/15 px-1.5 font-mono text-[10px] text-white/50">Ctrl B</kbd>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}

function RoleSwitcher() {
  const { resolvedTheme, setTheme } = useTheme()
  const user = useCurrentUser()
  const setUser = useOnip((s) => s.setUser)
  const router = useRouter()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex items-center gap-2.5 rounded-xl border bg-card py-1 pr-2 pl-1 text-left transition-colors hover:bg-muted">
          <Avatar className="size-8">
            <AvatarFallback className="bg-brand-navy text-[11px] font-bold text-white">{user.initiales}</AvatarFallback>
          </Avatar>
          <div className="hidden leading-tight sm:block">
            <div className="text-xs font-semibold">{user.nom}</div>
            <div className="text-[10px] text-muted-foreground">{ROLES[user.role].short}</div>
          </div>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))]">
        <DropdownMenuLabel className="text-xs">Changer de profil (démonstration des habilitations)</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {USERS.map((u) => (
          <DropdownMenuItem
            key={u.id}
            className="gap-3 py-2"
            onClick={() => {
              setUser(u.id)
              toast.success(`Connecté en tant que ${u.nom}`, { description: `${ROLES[u.role].label} · ${ROLES[u.role].perimetre}` })
              router.push("/tableau-de-bord")
            }}
          >
            <Avatar className="size-7">
              <AvatarFallback className={cn("text-[10px] font-bold", u.role === "dg" || u.role === "dga" || u.role === "dgaf" ? "bg-brand-navy text-white" : u.role === "agent" || u.role === "chef_equipe" ? "bg-brand-gold text-brand-deep" : "bg-secondary")}>
                {u.initiales}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold">{u.nom}</div>
              <div className="truncate text-[10px] text-muted-foreground">{u.titre}</div>
            </div>
            {u.id === user.id && <Check className="size-4 text-brand-azure" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 sm:hidden" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" /> {resolvedTheme === "dark" ? "Thème clair" : "Thème sombre"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/" className="gap-2">
            <LogOut className="size-4" /> Quitter la plateforme
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Notifications() {
  const user = useCurrentUser()
  const evenements = useOnip((s) => s.evenements)
  const markAllRead = useOnip((s) => s.markAllRead)
  const mine = evenements.filter((e) => e.pour.includes(user.role) && e.acteurId !== user.id).slice(0, 25)
  const unread = mine.filter((n) => !n.lu).length
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon-lg" className="relative rounded-xl" aria-label="Notifications">
          <Bell className="size-4" />
          {unread > 0 && <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-brand-red font-mono text-[9px] font-bold text-white">{unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="font-heading text-sm font-semibold">Notifications</div>
          {unread > 0 && (
            <button onClick={markAllRead} className="text-xs text-brand-azure hover:underline">
              Tout marquer lu
            </button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {mine.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">Aucune notification.</p>
          ) : (
            mine.map((n) => (
              <Link key={n.id} href={n.lien ?? "/journal"} className="flex gap-3 border-b px-4 py-3 last:border-0 hover:bg-muted/60">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.lu ? "bg-border" : "bg-brand-azure")} />
                <div>
                  <p className="text-xs leading-snug">{n.action}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {ROLES[n.role].short} · {fromNow(n.at)}
                  </p>
                </div>
              </Link>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Connexion : en ligne, faible ou hors ligne ; opérations en attente et synchronisation. */
function Connexion() {
  const reseau = useReseau()
  const enAttente = useOnip((s) => s.enAttente)
  const derniere = useOnip((s) => s.derniereSynchro)
  const synchroniser = useOnip((s) => s.synchroniser)
  const showMap = useOnip((s) => s.showMap)
  const toggleMap = useOnip((s) => s.toggleMap)
  const prevRef = useRef(reseau)

  // Retour du réseau : synchronisation automatique des opérations saisies hors connexion.
  useEffect(() => {
    const prev = prevRef.current
    prevRef.current = reseau
    if (prev === "hors_ligne" && reseau !== "hors_ligne") {
      const n = synchroniser()
      toast.success("Connexion rétablie", { description: n ? `${n} opération(s) synchronisée(s) avec la base de données.` : "Données à jour." })
    }
    if (prev !== "hors_ligne" && reseau === "hors_ligne") toast.warning("Hors connexion", { description: "Vous pouvez continuer à travailler : les saisies seront synchronisées au retour du réseau." })
    if (reseau === "faible" && prev === "en_ligne" && showMap) toast("Connexion faible détectée", { description: "Activez le mode économe (carte schématique) depuis l’indicateur de connexion." })
  }, [reseau]) // eslint-disable-line react-hooks/exhaustive-deps

  const meta = {
    en_ligne: { icon: Wifi, label: "En ligne", tone: "text-emerald-600 dark:text-emerald-400" },
    faible: { icon: SignalLow, label: "Connexion faible", tone: "text-amber-600 dark:text-amber-400" },
    hors_ligne: { icon: WifiOff, label: "Hors ligne", tone: "text-brand-red" },
  }[reseau]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="lg" className="relative gap-1.5 rounded-xl px-2.5" aria-label={`Connexion : ${meta.label}`}>
          <meta.icon className={cn("size-4", meta.tone)} />
          <span className="hidden text-xs xl:inline">{meta.label}</span>
          {enAttente.length > 0 && <span className="rounded-full bg-amber-500 px-1.5 font-mono text-[10px] font-bold text-white">{enAttente.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(20rem,calc(100vw-1.5rem))] space-y-3 text-xs">
        <div className="flex items-center gap-2 font-heading text-sm font-semibold">
          <meta.icon className={cn("size-4", meta.tone)} /> {meta.label}
        </div>
        <p className="text-muted-foreground">
          {reseau === "hors_ligne"
            ? "Les écrans déjà consultés restent disponibles. Vos saisies sont enregistrées sur l’appareil et seront envoyées dès le retour du réseau."
            : reseau === "faible"
              ? "Débit réduit : privilégiez le mode économe. Les saisies sont enregistrées localement d’abord."
              : "Les données sont synchronisées avec la base de données."}
        </p>
        <div className="rounded-xl border p-3">
          <div className="flex items-center justify-between">
            <span className="font-medium">Opérations en attente</span>
            <b className="font-mono">{enAttente.length}</b>
          </div>
          {enAttente.slice(-3).map((o) => (
            <p key={o.id} className="mt-1 truncate text-[11px] text-muted-foreground">• {o.label}</p>
          ))}
          <p className="mt-2 text-[10px] text-muted-foreground">Dernière synchronisation {fromNow(derniere)}</p>
        </div>
        <Button
          size="sm"
          className="w-full rounded-lg"
          disabled={reseau === "hors_ligne"}
          onClick={() => {
            const n = synchroniser()
            toast.success(n ? `${n} opération(s) synchronisée(s)` : "Données déjà à jour")
          }}
        >
          {enAttente.length ? <CloudUpload /> : <RefreshCw />} Synchroniser maintenant
        </Button>
        <label className="flex items-center justify-between gap-3 border-t pt-3">
          <span>
            <span className="block font-medium">Mode économe</span>
            <span className="text-[11px] text-muted-foreground">Carte schématique sans fond de carte (moins de données).</span>
          </span>
          <Switch checked={!showMap} onCheckedChange={toggleMap} />
        </label>
      </PopoverContent>
    </Popover>
  )
}

/** Devise d’affichage (USD / CDF), commune à toutes les pages ; rappel du taux en vigueur. */
function DeviseSwitcher() {
  const user = useCurrentUser()
  const devise = useOnip((s) => s.devise)
  const taux = useOnip((s) => s.tauxCDF)
  const setDevise = useOnip((s) => s.setDevise)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="lg" className="gap-1 rounded-xl px-2.5 font-mono text-xs font-bold" aria-label={`Devise d’affichage : ${DEVISES[devise].label}`}>
          <Coins className="size-4 text-brand-azure" />
          {devise}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(17rem,calc(100vw-1.5rem))]">
        <DropdownMenuLabel className="text-xs">Afficher les montants en</DropdownMenuLabel>
        {(Object.keys(DEVISES) as Devise[]).map((d) => (
          <DropdownMenuItem
            key={d}
            className="gap-3"
            onClick={() => {
              if (d === devise) return
              setDevise(d)
              toast(`Montants affichés en ${DEVISES[d].label.toLowerCase()}`, { description: `1 USD = ${taux.toLocaleString("fr-FR")} CDF` })
            }}
          >
            <span className="w-9 font-mono text-xs font-bold">{d}</span>
            <span className="flex-1 text-xs">{DEVISES[d].label}</span>
            {d === devise && <Check className="size-4 text-brand-azure" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
          Taux en vigueur : <b className="font-mono text-foreground">1 USD = {taux.toLocaleString("fr-FR")} CDF</b>
          <span className="block">Fixé par la {ROLES.dgaf.label}.</span>
        </div>
        {can(user, "modifierTaux") && (
          <DropdownMenuItem asChild>
            <Link href="/parametres" className="gap-2 text-xs"><Settings className="size-4" /> Modifier le taux</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button variant="outline" size="icon-lg" className="hidden rounded-xl sm:inline-flex" aria-label="Changer de thème" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun className="size-4 dark:hidden" />
      <Moon className="hidden size-4 dark:block" />
    </Button>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated()
  const [open, setOpen] = useState(false)
  const [cmd, setCmd] = useState(false)
  const pathname = usePathname()
  const reset = useOnip((s) => s.reset)
  const setUser = useOnip((s) => s.setUser)
  const user = useCurrentUser()
  const asParam = useSearchParams().get("as")
  const collapsedPref = useOnip((s) => s.sidebarCollapsed)
  const devise = useOnip((s) => s.devise)
  const tauxCDF = useOnip((s) => s.tauxCDF)
  const toggleSidebar = useOnip((s) => s.toggleSidebar)
  const collapsed = hydrated && collapsedPref

  // Lien de démonstration : ?as=u-dg ouvre l’écran avec ce profil.
  useEffect(() => {
    if (hydrated && asParam && USERS.some((u) => u.id === asParam)) setUser(asParam)
  }, [hydrated, asParam, setUser])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCmd((v) => !v)
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault()
        toggleSidebar()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [toggleSidebar])

  return (
    <div className="flex min-h-screen">
      <aside className={cn("no-print fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-300 ease-out lg:block", collapsed ? "w-18" : "w-64")}>
        {hydrated && <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />}
      </aside>
      <div className={cn("flex min-w-0 flex-1 flex-col transition-[padding] duration-300 ease-out", collapsed ? "lg:pl-18" : "lg:pl-64")}>
        <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/75 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:h-16 sm:gap-3 sm:px-4 md:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon-lg" className="hidden rounded-xl sm:inline-flex lg:hidden" aria-label="Menu">
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(18rem,85vw)] border-0 p-0" showCloseButton={false}>
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              {hydrated && <Sidebar onNavigate={() => setOpen(false)} />}
            </SheetContent>
          </Sheet>
          <button
            onClick={() => setCmd(true)}
            aria-label="Rechercher"
            className="flex size-10 shrink-0 items-center justify-center gap-2 rounded-xl border bg-card text-sm text-muted-foreground transition-colors hover:border-brand-azure/40 sm:h-9 sm:w-auto sm:max-w-md sm:min-w-0 sm:flex-1 sm:justify-start sm:px-3"
          >
            <Search className="size-4 shrink-0" />
            <span className="hidden truncate sm:inline">Rechercher un agent, une campagne, une zone…</span>
            <kbd className="ml-auto hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {hydrated && (
              <span className="hidden items-center gap-1.5 rounded-xl border bg-card px-2.5 py-2 text-xs font-medium md:flex">
                <span className="size-2 rounded-full bg-brand-azure" />
                {ROLES[user.role].perimetre}
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-lg"
              className="hidden rounded-xl md:inline-flex"
              aria-label="Réinitialiser la démo"
              title="Réinitialiser les données de démonstration"
              onClick={() => {
                reset()
                toast("Données de démonstration réinitialisées")
              }}
            >
              <RotateCcw className="size-4" />
            </Button>
            {hydrated && <Connexion />}
            {hydrated && <DeviseSwitcher />}
            <ThemeToggle />
            {hydrated && <Notifications />}
            {hydrated ? <RoleSwitcher /> : <Skeleton className="h-10 w-16 rounded-xl sm:w-40" />}
          </div>
        </header>
        <main className="relative flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-dots opacity-60 mask-fade-b" />
          <div className="relative mx-auto w-full max-w-[1440px] px-3 py-5 sm:px-4 sm:py-6 md:px-8 md:py-8">
            {hydrated ? (
              // Changement de devise ou de taux : la page est redessinée pour recalculer tous les montants.
              <motion.div key={`${pathname}|${devise}|${tauxCDF}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                {children}
              </motion.div>
            ) : (
              <div className="space-y-4">
                <Skeleton className="h-10 w-72" />
                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-32 rounded-2xl" />
                  ))}
                </div>
                <Skeleton className="h-96 rounded-2xl" />
              </div>
            )}
          </div>
          <footer className="relative mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-1 border-t px-4 py-4 text-[11px] text-muted-foreground sm:flex-row md:px-8">
            <span>ONIP · Pilotage des campagnes d’adressage — données de démonstration</span>
            <PoweredBy />
          </footer>
        </main>
      </div>
      {hydrated && <BottomNav onMenu={() => setOpen(true)} />}
      {hydrated && <CommandMenu open={cmd} onOpenChange={setCmd} />}
    </div>
  )
}
