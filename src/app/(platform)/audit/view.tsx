"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowRight, Lock, Search, ShieldCheck } from "lucide-react"
import { useCurrentUser, useNow, useOnip } from "@/lib/store"
import { isDirection } from "@/lib/scope"
import { AUDIT_CATEGORIE, ROLES, SUPERVISEURS, USERS } from "@/lib/referentiels"
import { DAY, fmtDate, fromNow, num } from "@/lib/format"
import type { AuditCategorie } from "@/lib/types"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Empty, ExportMenu, Kpi, PageHeader, Panel, Pill } from "@/components/platform/bits"

const PAGE = 150

export default function View() {
  const user = useCurrentUser()
  const audit = useOnip((s) => s.audit)
  const now = useNow()
  const [q, setQ] = useState("")
  const [cat, setCat] = useState<AuditCategorie | "all">("all")
  const [acteur, setActeur] = useState("all")
  const [limit, setLimit] = useState(PAGE)
  const nom = (id: string) => USERS.find((u) => u.id === id)?.nom ?? SUPERVISEURS[id] ?? id

  const acteurs = useMemo(() => [...new Set(audit.map((a) => a.acteurId))], [audit])
  const list = useMemo(
    () =>
      audit.filter(
        (a) =>
          (cat === "all" || a.categorie === cat) &&
          (acteur === "all" || a.acteurId === acteur) &&
          (!q || `${a.action} ${a.cible} ${a.avant ?? ""} ${a.apres ?? ""} ${a.motif ?? ""} ${nom(a.acteurId)}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [audit, cat, acteur, q]
  )
  const recents = audit.filter((a) => now - new Date(a.at).getTime() < 30 * DAY)
  const compte = (c: AuditCategorie) => recents.filter((a) => a.categorie === c).length

  if (!isDirection(user.role))
    return <Empty icon={Lock} title="Accès réservé" text="Le journal d’audit est réservé à la Direction générale." />

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Journal d’audit"
        description="Changements importants de la plateforme : taux de change, décisions du circuit de paie, budgets, barèmes, registre, affectations et habilitations. Chaque entrée indique l’auteur, la date, la valeur avant et après, et le motif. Le journal est en ajout seul : aucune entrée ne peut être modifiée ni supprimée."
        actions={
          <ExportMenu
            name="journal-audit"
            title="Journal d’audit"
            rows={list}
            columns={[
              { key: "date", label: "Date", value: (a) => fmtDate(a.at, "dd/MM/yyyy HH:mm") },
              { key: "auteur", label: "Auteur", value: (a) => nom(a.acteurId) },
              { key: "role", label: "Profil", value: (a) => ROLES[a.role].label },
              { key: "categorie", label: "Domaine", value: (a) => AUDIT_CATEGORIE[a.categorie].label },
              { key: "action", label: "Changement", value: (a) => a.action },
              { key: "objet", label: "Objet", value: (a) => a.cible },
              { key: "avant", label: "Avant", value: (a) => a.avant ?? "" },
              { key: "apres", label: "Après", value: (a) => a.apres ?? "" },
              { key: "motif", label: "Motif", value: (a) => a.motif ?? "" },
            ]}
          />
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={ShieldCheck} label="Changements tracés" value={audit.length} hint={`${num(recents.length)} sur les 30 derniers jours`} accent="bg-brand-navy" />
        <Kpi icon={ShieldCheck} label="Décisions de paie" value={compte("paie")} hint="Attestations, validations, approbations, confirmations (30 j)" accent="bg-emerald-600" />
        <Kpi icon={ShieldCheck} label="Finances" value={compte("parametres") + compte("budget") + compte("baremes")} hint="Taux de change, budgets et barèmes (30 j)" accent="bg-amber-500" />
        <Kpi icon={ShieldCheck} label="Registre & affectations" value={compte("registre") + compte("affectations") + compte("habilitations")} hint="Imports, identifiants, affectations, superviseurs (30 j)" accent="bg-brand-azure" />
      </div>

      <Panel>
        <div className="mb-4 flex flex-col gap-2 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} placeholder="Rechercher un lot, un quartier, un agent, un motif…" className="h-9 rounded-xl pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex">
            <Select value={cat} onValueChange={(v) => { setCat(v as AuditCategorie | "all"); setLimit(PAGE) }}>
              <SelectTrigger className="h-9 w-full rounded-xl md:w-44" aria-label="Domaine"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les domaines</SelectItem>
                {(Object.keys(AUDIT_CATEGORIE) as AuditCategorie[]).map((c) => <SelectItem key={c} value={c}>{AUDIT_CATEGORIE[c].label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={acteur} onValueChange={(v) => { setActeur(v); setLimit(PAGE) }}>
              <SelectTrigger className="h-9 w-full rounded-xl md:w-56" aria-label="Auteur"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les auteurs</SelectItem>
                {acteurs.map((id) => <SelectItem key={id} value={id}>{nom(id)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="mb-2 text-xs text-muted-foreground">{num(list.length)} entrée(s)</div>

        {list.length === 0 ? (
          <Empty icon={ShieldCheck} title="Aucune entrée" text="Aucun changement ne correspond à ces critères." />
        ) : (
          <div className="-mx-4 overflow-x-auto sm:-mx-5">
            <table className="mh-2 mh-3 w-full text-sm md:min-w-[920px]">
              <thead>
                <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 pb-2 font-medium">Changement</th>
                  <th className="pb-2 font-medium">Auteur</th>
                  <th className="pb-2 font-medium">Avant → après</th>
                  <th className="px-5 pb-2 text-right font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map((a) => (
                  <tr key={a.id} className="border-b align-top last:border-0 hover:bg-muted/40">
                    <td className="px-5 py-3">
                      <Pill tone={AUDIT_CATEGORIE[a.categorie].tone} className="mb-1 px-2 text-[10px]">{AUDIT_CATEGORIE[a.categorie].label}</Pill>
                      <div className="font-medium">
                        {a.lien ? <Link href={a.lien} className="hover:text-brand-azure">{a.action}</Link> : a.action}
                      </div>
                      {a.motif && <div className="mt-0.5 text-xs text-muted-foreground">Motif : {a.motif}</div>}
                      <div className="mt-1 text-[11px] text-muted-foreground md:hidden">
                        {nom(a.acteurId)} · {ROLES[a.role].short}
                        {(a.avant || a.apres) && <span className="block font-mono">{a.avant ? `${a.avant} → ` : ""}{a.apres}</span>}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="font-medium">{nom(a.acteurId)}</div>
                      <div className="text-muted-foreground">{ROLES[a.role].label}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {a.avant || a.apres ? (
                        <span className="flex flex-wrap items-center gap-1.5 font-mono">
                          {a.avant && <span className="text-muted-foreground line-through decoration-muted-foreground/50">{a.avant}</span>}
                          {a.avant && <ArrowRight className="size-3 shrink-0" />}
                          <span className="font-semibold">{a.apres}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right text-xs max-md:pl-0 md:whitespace-nowrap">
                      <div>{fmtDate(a.at, "d MMM yyyy")}</div>
                      <div className="text-muted-foreground">{fmtDate(a.at, "HH:mm")} · {fromNow(a.at)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > limit && (
          <div className="mt-4 text-center">
            <button className="text-sm text-brand-azure hover:underline" onClick={() => setLimit((l) => l + PAGE)}>
              Afficher plus ({num(list.length - limit)} restantes)
            </button>
          </div>
        )}
      </Panel>
    </>
  )
}
