"use client"

import { create } from "zustand"
import { persist, createJSONStorage } from "zustand/middleware"
import { useState, useSyncExternalStore } from "react"
import type {
  Affectation, Agent, AgentStatut, AuditEntry, Campagne, Evenement, Fonction, Formulaire, FormulaireChamp, Lot, OperationHorsLigne, PieceType, Role, Zone, ZoneStatut,
} from "./types"
import { createSeed, type Seed } from "./seed"
import { CATEGORIES, SUPERVISEURS, USERS, ZONE_STATUT } from "./referentiels"
import { appliquerDevise, TAUX_CDF_DEFAUT, type Devise } from "./devise"
import { fmtUsd } from "./format"

/** Ligne du fichier d’import du registre (Excel ou CSV du département chargé du recrutement). */
export interface ImportRow {
  identifiant: string
  nom: string
  postnom: string
  prenom: string
  sexe: "M" | "F"
  telephone: string
  mobileMoney?: string
  operateur?: Agent["operateur"]
  pieceType?: PieceType
  pieceNumero?: string
  nin?: string
  fonction?: Fonction
  niveauEtude?: string
  commune?: string
}

export interface AffectationInput {
  campagneId: string
  zoneId: string
  groupeId?: string
  fonction?: Fonction
  categorieId?: string
  debut: string
  fin: string
}

interface State extends Seed {
  userId: string
  sidebarCollapsed: boolean
  /** Affichage de la carte des zones (mémorisé entre les visites). */
  showMap: boolean
  /** Opérations saisies hors connexion, en attente de synchronisation. */
  enAttente: OperationHorsLigne[]
  derniereSynchro: string
  /** Devise d’affichage des montants (préférence de l’appareil). */
  devise: Devise
  /** Taux en vigueur : nombre de francs congolais pour 1 dollar américain (fixé par la DGA Finances). */
  tauxCDF: number
  setDevise: (d: Devise) => void
  setTaux: (taux: number, motif: string) => void
  toggleMap: () => void
  setUser: (id: string) => void
  toggleSidebar: () => void
  reset: () => void
  markAllRead: () => void
  log: (action: string, cible: string, pour: Role[], lien?: string) => void
  synchroniser: () => number
  setZoneStatut: (zoneId: string, statut: ZoneStatut) => void
  setBudgetZone: (zoneId: string, montant: number) => void
  transmettrePresence: (lotId: string, groupeId: string) => void
  soumettreLot: (lotId: string, attestation: { zoneIds: string[]; fiches: string[]; note?: string }) => void
  validerLot: (lotId: string) => void
  rejeterLot: (lotId: string, motif: string) => void
  approuverLot: (lotId: string) => void
  confirmerPaiements: (lotId: string, opts: { reference: string; echecs: string[]; motif?: string }) => void
  relancerPaiement: (paiementId: string) => void
  relancerEchecs: (campagneId?: string) => number
  importerAgents: (rows: ImportRow[], fichier: string) => { ajoutes: number; maj: number }
  affecterAgents: (agentIds: string[], a: AffectationInput) => { ok: string[]; bloques: { agentId: string; raison: string }[] }
  cloturerAffectation: (affId: string, statut: "cloturee" | "suspendue", motif?: string) => void
  setAgentStatut: (agentId: string, statut: AgentStatut) => void
  setAgentBareme: (agentId: string, categorieId: string) => void
  setAgentIdentite: (agentId: string, patch: Partial<Pick<Agent, "mobileMoney" | "pieceType" | "pieceNumero" | "nin" | "photo">>) => void
  setGroupeSuperviseur: (groupeId: string, superviseurId: string) => void
  creerCampagne: (c: Omit<Campagne, "id" | "statut" | "couleur" | "budgetUSD">, quartiers: { nom: string; budgetUSD: number }[]) => string
  setBareme: (catId: string, montant: number) => void
  signalerAnomalie: (paiementId: string, texte: string) => void
  ajouterFormulaire: (f: Omit<Formulaire, "id" | "statut" | "scanneLe" | "scannePar">) => string
  validerFormulaire: (id: string, champs: Record<FormulaireChamp, string>) => void
  rejeterFormulaire: (id: string, note: string) => void
}

const fresh = () => createSeed()
const ref = (prefix: string, n = 8) => prefix + Math.floor(10 ** (n - 1) + Math.random() * 9 * 10 ** (n - 1))
const PALETTE = ["#1d4ed8", "#0891b2", "#7c3aed", "#059669", "#ea580c", "#db2777", "#0d9488", "#4f46e5", "#b45309"]
const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false
const day = (d: string) => new Date(d).toISOString().slice(0, 10)
/** Deux périodes [debut, fin] se chevauchent-elles ? */
export const chevauche = (a: { debut: string; fin: string }, b: { debut: string; fin: string }) => day(a.debut) <= day(b.fin) && day(b.debut) <= day(a.fin)
/** Une campagne non clôturée occupe sa commune (une seule campagne active à la fois par commune). */
export const campagneActive = (c: Campagne) => c.statut !== "cloturee"

export const useOnip = create<State>()(
  persist(
    (set, get) => {
      const me = () => USERS.find((u) => u.id === get().userId)!
      const push = (e: Omit<Evenement, "id" | "at" | "acteurId" | "role">) => {
        const u = me()
        const ev: Evenement = { ...e, id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), acteurId: u.id, role: u.role, lu: false }
        set({ evenements: [ev, ...get().evenements].slice(0, 400) })
        // Hors connexion : l’opération est enregistrée localement et mise en file pour synchronisation.
        if (isOffline()) set({ enAttente: [...get().enAttente, { id: ev.id, at: ev.at, label: ev.action }] })
      }
      /** Journal d’audit : changements importants, attribués et horodatés (ajout seul). */
      const tracer = (e: Omit<AuditEntry, "id" | "at" | "acteurId" | "role">) => {
        const u = me()
        const entry: AuditEntry = { ...e, id: `au-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), acteurId: u.id, role: u.role }
        set({ audit: [entry, ...get().audit].slice(0, 2000) })
      }
      const note = (l: Lot, texte: string) => [...(l.historique ?? []), { at: new Date().toISOString(), role: me().role, auteur: me().nom, texte }]
      const patchLot = (lotId: string, f: (l: Lot) => Partial<Lot>) => set({ lots: get().lots.map((l) => (l.id === lotId ? { ...l, ...f(l) } : l)) })
      return {
        ...fresh(),
        userId: "u-dga",
        sidebarCollapsed: false,
        showMap: true,
        enAttente: [],
        derniereSynchro: new Date().toISOString(),
        devise: "USD",
        tauxCDF: TAUX_CDF_DEFAUT,
        setDevise: (devise) => {
          appliquerDevise(devise, get().tauxCDF)
          set({ devise })
        },
        setTaux: (taux, motif) => {
          const avant = get().tauxCDF
          if (!(taux > 0) || taux === avant) return
          appliquerDevise(get().devise, taux)
          set({ tauxCDF: taux })
          const f = (n: number) => `1 USD = ${n.toLocaleString("fr-FR")} CDF`
          tracer({ categorie: "parametres", action: "Taux de change CDF/USD modifié", cible: "taux-cdf", avant: f(avant), apres: f(taux), motif, lien: "/parametres" })
          push({ action: `Taux de change mis à jour : ${f(taux)} (auparavant ${avant.toLocaleString("fr-FR")})`, cible: "taux-cdf", lien: "/parametres", pour: ["dg", "dga", "superviseur"] })
        },
        toggleMap: () => set({ showMap: !get().showMap }),
        setUser: (id) => set({ userId: id }),
        toggleSidebar: () => set({ sidebarCollapsed: !get().sidebarCollapsed }),
        reset: () => {
          appliquerDevise(get().devise, TAUX_CDF_DEFAUT)
          set({ ...fresh(), enAttente: [], tauxCDF: TAUX_CDF_DEFAUT })
        },
        markAllRead: () => {
          const role = me().role
          set({ evenements: get().evenements.map((e) => (e.pour.includes(role) ? { ...e, lu: true } : e)) })
        },
        log: (action, cible, pour, lien) => push({ action, cible, pour, lien }),
        synchroniser: () => {
          const n = get().enAttente.length
          set({ enAttente: [], derniereSynchro: new Date().toISOString() })
          if (n) push({ action: `${n} opération(s) saisie(s) hors connexion synchronisée(s) avec la base de données`, cible: "sync", pour: ["dga"] })
          return n
        },

        setZoneStatut: (zoneId, statut) => {
          const z = get().zones.find((x) => x.id === zoneId)
          if (!z || z.statut === statut) return
          const patch: Partial<Zone> = { statut, majLe: new Date().toISOString() }
          if (statut === "terminee" && z.menagesRecenses < z.objectifMenages * 0.95) {
            patch.menagesRecenses = Math.round(z.objectifMenages * 0.98)
            patch.adressesAttribuees = Math.round(z.objectifMenages * 0.93)
          }
          if (statut === "en_cours" && z.menagesRecenses === 0) {
            patch.menagesRecenses = Math.round(z.objectifMenages * 0.04)
            patch.adressesAttribuees = Math.round(z.objectifMenages * 0.035)
          }
          const zones = get().zones.map((x) => (x.id === zoneId ? { ...x, ...patch } : x))
          const campagnes = get().campagnes.map((c) =>
            c.id === z.campagneId && c.statut === "planifiee" && statut !== "preparation" ? { ...c, statut: "en_cours" as const } : c
          )
          set({ zones, campagnes })
          const c = campagnes.find((x) => x.id === z.campagneId)!
          push({ action: `Zone ${z.nom} (${c.code}) : ${ZONE_STATUT[z.statut].label} → ${ZONE_STATUT[statut].label}`, cible: z.id, lien: `/campagnes/${c.id}`, pour: ["dg", "dga", "superviseur"] })
        },
        setBudgetZone: (zoneId, montant) => {
          const z = get().zones.find((x) => x.id === zoneId)
          if (!z) return
          const zones = get().zones.map((x) => (x.id === zoneId ? { ...x, budgetUSD: montant } : x))
          const total = zones.filter((x) => x.campagneId === z.campagneId).reduce((a, x) => a + x.budgetUSD, 0)
          set({ zones, campagnes: get().campagnes.map((c) => (c.id === z.campagneId ? { ...c, budgetUSD: total } : c)) })
          tracer({ categorie: "budget", action: `Budget du quartier ${z.nom} modifié`, cible: zoneId, avant: fmtUsd(z.budgetUSD), apres: fmtUsd(montant), lien: "/budget" })
          push({ action: `Budget du quartier ${z.nom} : ${fmtUsd(z.budgetUSD)} → ${fmtUsd(montant)} (frais mobile money inclus)`, cible: zoneId, lien: "/budget", pour: ["dg", "dga"] })
        },

        transmettrePresence: (lotId, groupeId) => {
          patchLot(lotId, (l) => ({ presences: [...new Set([...(l.presences ?? []), groupeId])] }))
          const g = get().groupes.find((x) => x.id === groupeId)
          push({ action: `Fiche de présence de ${g?.nom ?? groupeId} transmise au superviseur (lot ${lotId})`, cible: lotId, lien: "/paie", pour: ["superviseur"] })
        },
        soumettreLot: (lotId, att) => {
          const now = new Date().toISOString()
          patchLot(lotId, (l) => ({
            statut: "soumis", soumisLe: now, motifRejet: undefined,
            attestation: { le: now, par: me().id, ...att },
            historique: note(l, `${l.statut === "rejete" ? "Lot corrigé et soumis à nouveau" : "Fin des travaux attestée"} — ${att.zoneIds.length} zone(s), ${att.fiches.length} fiche(s) de présence jointe(s)${att.note ? ` : ${att.note}` : ""}`),
          }))
          tracer({ categorie: "paie", action: `Lot ${lotId} attesté et soumis à la DGA Finances`, cible: lotId, apres: `${att.zoneIds.length} zone(s), ${att.fiches.length} fiche(s) de présence`, motif: att.note, lien: "/paie" })
          push({ action: `Lot ${lotId} : fin des travaux attestée, fiches de présence jointes — soumis à la DGA Finances`, cible: lotId, lien: "/paie", pour: ["dgaf"] })
        },
        validerLot: (lotId) => {
          patchLot(lotId, (l) => ({ statut: "valide_finances", valideLe: new Date().toISOString(), historique: note(l, "Lot validé par la DGA Finances") }))
          tracer({ categorie: "paie", action: `Lot ${lotId} validé par la DGA Finances`, cible: lotId, avant: "À valider", apres: "À approuver (DG)", lien: "/paie" })
          push({ action: `Lot ${lotId} validé par la DGA Finances — montants à approuver par le DG`, cible: lotId, lien: "/paie", pour: ["dg", "dga", "superviseur"] })
        },
        rejeterLot: (lotId, motif) => {
          patchLot(lotId, (l) => ({ statut: "rejete", motifRejet: motif, historique: note(l, `Renvoyé au superviseur : ${motif}`) }))
          tracer({ categorie: "paie", action: `Lot ${lotId} renvoyé au superviseur`, cible: lotId, avant: "À valider", apres: "Renvoyé pour correction", motif, lien: "/paie" })
          push({ action: `Lot ${lotId} renvoyé au superviseur : ${motif}`, cible: lotId, lien: "/paie", pour: ["superviseur"] })
        },
        approuverLot: (lotId) => {
          patchLot(lotId, (l) => ({ statut: "approuve_dg", approuveLe: new Date().toISOString(), historique: note(l, "Montants approuvés par le DG") }))
          tracer({ categorie: "paie", action: `Lot ${lotId} : montants approuvés par le DG`, cible: lotId, avant: "À approuver", apres: "À payer (hors plateforme)", lien: "/paie" })
          push({ action: `Lot ${lotId} : montants approuvés par le DG — paiement à exécuter hors plateforme puis à confirmer`, cible: lotId, lien: "/paie", pour: ["dga", "dgaf", "superviseur"] })
        },
        confirmerPaiements: (lotId, { reference, echecs, motif }) => {
          const done = new Date().toISOString()
          const ko = new Set(echecs)
          let n = 0
          let montant = 0
          const paiements = get().paiements.map((p) => {
            if (p.lotId !== lotId || p.statut !== "en_attente") return p
            if (ko.has(p.id)) return { ...p, statut: "echec" as const, motifEchec: motif || "Paiement non abouti (signalé à la confirmation)" }
            n++
            montant += p.net
            return { ...p, statut: "paye" as const, payeLe: done, reference: `${reference}-${String(n).padStart(3, "0")}` }
          })
          set({ paiements })
          patchLot(lotId, (l) => ({ statut: "decaisse", decaisseLe: done, historique: note(l, `Paiements confirmés (réf. ${reference}) : ${n} payé(s)${ko.size ? `, ${ko.size} en échec` : ""}`) }))
          tracer({ categorie: "paie", action: `Paiements du lot ${lotId} confirmés`, cible: lotId, apres: `${n} payé(s), ${fmtUsd(montant, true)} — réf. ${reference}${ko.size ? ` ; ${ko.size} en échec` : ""}`, motif: ko.size ? motif : undefined, lien: "/paie" })
          push({ action: `Paiements du lot ${lotId} confirmés : ${n} payé(s), ${fmtUsd(montant)} (réf. ${reference})${ko.size ? ` — ${ko.size} en échec` : ""}`, cible: lotId, lien: "/paie", pour: ["dg", "dga", "superviseur", "chef_equipe", "agent"] })
        },
        relancerPaiement: (id) => {
          const p = get().paiements.find((x) => x.id === id)
          if (!p) return
          set({ paiements: get().paiements.map((x) => (x.id === id ? { ...x, statut: "paye", motifEchec: undefined, payeLe: new Date().toISOString(), reference: ref("REP-", 6) } : x)) })
          tracer({ categorie: "paie", action: `Paiement ${id} repris et confirmé`, cible: id, avant: `Échec : ${p.motifEchec ?? "—"}`, apres: `Payé (${fmtUsd(p.net, true)})`, lien: "/paie" })
          push({ action: `Paiement ${id} repris et confirmé`, cible: id, lien: "/paie", pour: ["dg", "superviseur"] })
        },
        relancerEchecs: (campagneId) => {
          const ids = get().paiements.filter((p) => p.statut === "echec" && (!campagneId || p.campagneId === campagneId)).map((p) => p.id)
          if (!ids.length) return 0
          const now = new Date().toISOString()
          set({ paiements: get().paiements.map((x) => (ids.includes(x.id) ? { ...x, statut: "paye", motifEchec: undefined, payeLe: now, reference: ref("REP-", 6) } : x)) })
          tracer({ categorie: "paie", action: `${ids.length} paiement(s) en échec repris et confirmé(s)`, cible: campagneId ?? "toutes campagnes", apres: ids.join(", ").slice(0, 300), lien: "/paie" })
          push({ action: `${ids.length} paiement(s) en échec repris et confirmé(s)`, cible: "paie", lien: "/paie", pour: ["dg", "superviseur"] })
          return ids.length
        },

        importerAgents: (rows, fichier) => {
          const agents = [...get().agents]
          const now = new Date().toISOString()
          let ajoutes = 0
          let maj = 0
          let n = agents.reduce((m, a) => Math.max(m, Number(a.id.slice(3)) || 0), 0)
          for (const r of rows) {
            const i = agents.findIndex((a) => a.identifiant === r.identifiant)
            const fonction = r.fonction ?? "recenseur"
            const base = {
              nom: r.nom, postnom: r.postnom, prenom: r.prenom, sexe: r.sexe, telephone: r.telephone, mobileMoney: r.mobileMoney || undefined,
              operateur: r.operateur ?? "M-Pesa", pieceType: r.pieceType, pieceNumero: r.pieceNumero || undefined, nin: r.nin || undefined,
              niveauEtude: r.niveauEtude ?? "", commune: r.commune ?? "",
            }
            if (i >= 0) {
              // Même identifiant : la fiche existante est mise à jour (jamais dupliquée).
              agents[i] = { ...agents[i], ...Object.fromEntries(Object.entries(base).filter(([, v]) => v !== undefined && v !== "")) }
              maj++
            } else {
              n++
              agents.push({
                id: `AG-${String(n).padStart(4, "0")}`, matricule: `ONIP-${String(n).padStart(6, "0")}`, identifiant: r.identifiant, ...base,
                canal: "mobile_money", source: "import", importLe: now, fonction, categorieId: CATEGORIES.find((c) => c.fonction === fonction)!.id,
                campagneId: "", groupeId: "", statut: "actif", recruteLe: now, tablette: "—", fiches: 0, joursPrestes: 0, derniereSync: now,
              })
              ajoutes++
            }
          }
          set({ agents })
          tracer({ categorie: "registre", action: `Import du registre « ${fichier} »`, cible: "registre", apres: `${ajoutes} ajouté(s), ${maj} mis à jour`, lien: "/registre" })
          push({ action: `Import du registre « ${fichier} » : ${ajoutes} agent(s) ajouté(s), ${maj} mis à jour`, cible: "registre", lien: "/registre", pour: ["dg", "dgaf", "superviseur"] })
          return { ajoutes, maj }
        },
        affecterAgents: (agentIds, a) => {
          const s = get()
          const c = s.campagnes.find((x) => x.id === a.campagneId)
          const z = s.zones.find((x) => x.id === a.zoneId)
          if (!c || !z) return { ok: [], bloques: agentIds.map((agentId) => ({ agentId, raison: "Campagne ou quartier introuvable" })) }
          const ok: string[] = []
          const bloques: { agentId: string; raison: string }[] = []
          const nouvelles: Affectation[] = []
          let k = s.affectations.length
          for (const agentId of agentIds) {
            const ag = s.agents.find((x) => x.id === agentId)
            if (!ag) continue
            if (ag.statut === "sorti") {
              bloques.push({ agentId, raison: "Agent radié du registre" })
              continue
            }
            const conflit = s.affectations.find((x) => x.agentId === agentId && x.statut === "active" && chevauche(x, a))
            if (conflit) {
              const cc = s.campagnes.find((x) => x.id === conflit.campagneId)
              bloques.push({ agentId, raison: `Affectation active sur ${cc?.code ?? conflit.campagneId} jusqu’au ${new Date(conflit.fin).toLocaleDateString("fr-FR")} : la clôturer ou la suspendre avant réaffectation` })
              continue
            }
            k++
            const fonction = a.fonction ?? ag.fonction
            nouvelles.push({
              id: `AFF-${String(k).padStart(5, "0")}`, agentId, campagneId: c.id, zoneId: z.id, groupeId: a.groupeId ?? z.groupeId, fonction,
              categorieId: a.categorieId ?? (a.fonction ? CATEGORIES.find((x) => x.fonction === fonction)!.id : ag.categorieId), debut: a.debut, fin: a.fin, statut: "active",
            })
            ok.push(agentId)
          }
          const byAgent = new Map(nouvelles.map((x) => [x.agentId, x]))
          set({
            affectations: [...s.affectations, ...nouvelles],
            agents: s.agents.map((ag) => {
              const x = byAgent.get(ag.id)
              return x ? { ...ag, campagneId: x.campagneId, groupeId: x.groupeId, zoneId: x.zoneId, fonction: x.fonction, categorieId: x.categorieId, statut: "actif", tablette: ag.tablette === "—" ? `TAB-${c.code.slice(4)}-${ag.id.slice(3)}` : ag.tablette } : ag
            }),
          })
          if (ok.length) tracer({ categorie: "affectations", action: `${ok.length} agent(s) affecté(s) à ${c.code} — ${z.nom}`, cible: c.id, apres: `${ok.join(", ").slice(0, 300)} · du ${new Date(a.debut).toLocaleDateString("fr-FR")} au ${new Date(a.fin).toLocaleDateString("fr-FR")}`, lien: `/campagnes/${c.id}` })
          if (ok.length) push({ action: `${ok.length} agent(s) du registre affecté(s) à ${c.code} — quartier ${z.nom}`, cible: c.id, lien: `/campagnes/${c.id}`, pour: ["dg", "dga", "dgaf", "superviseur"] })
          return { ok, bloques }
        },
        cloturerAffectation: (affId, statut, motif) => {
          const x = get().affectations.find((a) => a.id === affId)
          if (!x) return
          const now = new Date().toISOString()
          set({
            affectations: get().affectations.map((a) =>
              a.id === affId ? { ...a, statut, closLe: now, motif, fin: statut === "cloturee" && a.fin > now ? now : a.fin } : a
            ),
            agents: statut === "suspendue" ? get().agents.map((ag) => (ag.id === x.agentId ? { ...ag, statut: "suspendu" } : ag)) : get().agents,
          })
          const ag = get().agents.find((a) => a.id === x.agentId)
          const c = get().campagnes.find((a) => a.id === x.campagneId)
          tracer({ categorie: "affectations", action: `Affectation ${affId} de ${ag?.prenom} ${ag?.nom} ${statut === "cloturee" ? "clôturée" : "suspendue"}`, cible: x.agentId, avant: "Active", apres: statut === "cloturee" ? "Clôturée" : "Suspendue", motif, lien: `/agents/${x.agentId}` })
          push({ action: `Affectation de ${ag?.prenom} ${ag?.nom} (${c?.code}) ${statut === "cloturee" ? "clôturée" : "suspendue"}${motif ? ` : ${motif}` : ""}`, cible: x.agentId, lien: `/agents/${x.agentId}`, pour: ["dga", "superviseur"] })
        },
        setAgentStatut: (agentId, statut) => {
          const a = get().agents.find((x) => x.id === agentId)
          const affs = get().affectations
          const now = new Date().toISOString()
          let affectations = affs
          if (statut === "suspendu") affectations = affs.map((x) => (x.agentId === agentId && x.statut === "active" ? { ...x, statut: "suspendue", closLe: now } : x))
          if (statut === "actif") {
            // Réactivation : reprend la dernière affectation suspendue si elle ne chevauche aucune affectation active.
            const sus = affs.filter((x) => x.agentId === agentId && x.statut === "suspendue").sort((p, q) => q.debut.localeCompare(p.debut))[0]
            if (sus && !affs.some((x) => x.agentId === agentId && x.statut === "active" && chevauche(x, sus)))
              affectations = affs.map((x) => (x.id === sus.id ? { ...x, statut: "active", closLe: undefined } : x))
          }
          set({ affectations, agents: get().agents.map((x) => (x.id === agentId ? { ...x, statut } : x)) })
          if (a && a.statut !== statut) tracer({ categorie: "registre", action: `Statut de ${a.prenom} ${a.nom} modifié`, cible: agentId, avant: a.statut, apres: statut, lien: `/agents/${agentId}` })
          if (a) push({ action: `Statut de ${a.prenom} ${a.nom} : ${statut}`, cible: agentId, lien: `/agents/${agentId}`, pour: ["dga", "superviseur"] })
        },
        setAgentBareme: (agentId, categorieId) => {
          const a = get().agents.find((x) => x.id === agentId)
          const cat = get().categories.find((x) => x.id === categorieId)
          set({
            agents: get().agents.map((x) => (x.id === agentId ? { ...x, categorieId } : x)),
            affectations: get().affectations.map((x) => (x.agentId === agentId && x.statut === "active" ? { ...x, categorieId } : x)),
          })
          if (a && cat) tracer({ categorie: "baremes", action: `Barème de ${a.prenom} ${a.nom} modifié`, cible: agentId, avant: get().categories.find((x) => x.id === a.categorieId)?.code ?? a.categorieId, apres: cat.code, lien: `/agents/${agentId}` })
          if (a && cat) push({ action: `Barème de ${a.prenom} ${a.nom} : ${cat.code} — ${cat.libelle}`, cible: agentId, lien: `/agents/${agentId}`, pour: ["dga", "dgaf"] })
        },
        setAgentIdentite: (agentId, patch) => {
          const prev = get().agents.find((x) => x.id === agentId)
          // Le numéro mobile money détermine où l’agent est payé : tout changement est tracé avec l’ancienne valeur.
          if (prev) {
            const champs = (Object.keys(patch) as (keyof typeof patch)[]).filter((k) => k !== "photo" && patch[k] !== prev[k])
            if (champs.length) tracer({ categorie: "registre", action: `Identification de ${prev.prenom} ${prev.nom} modifiée (${champs.join(", ")})`, cible: agentId, avant: champs.map((k) => `${k} : ${prev[k] ?? "—"}`).join(" ; "), apres: champs.map((k) => `${k} : ${patch[k] ?? "—"}`).join(" ; "), lien: `/agents/${agentId}` })
          }
          set({ agents: get().agents.map((x) => (x.id === agentId ? { ...x, ...patch } : x)) })
          const a = get().agents.find((x) => x.id === agentId)
          if (a) push({ action: `Identification de ${a.prenom} ${a.nom} complétée (${Object.keys(patch).join(", ")})`, cible: agentId, lien: `/agents/${agentId}`, pour: ["dga"] })
        },
        setGroupeSuperviseur: (groupeId, superviseurId) => {
          const g = get().groupes.find((x) => x.id === groupeId)
          if (!g || g.superviseurId === superviseurId) return
          const c = get().campagnes.find((x) => x.id === g.campagneId)
          set({ groupes: get().groupes.map((x) => (x.id === groupeId ? { ...x, superviseurId } : x)) })
          tracer({ categorie: "habilitations", action: `${g.nom} (${c?.code ?? g.campagneId}) : superviseur changé`, cible: groupeId, avant: SUPERVISEURS[g.superviseurId] ?? g.superviseurId, apres: SUPERVISEURS[superviseurId] ?? superviseurId, lien: "/groupes" })
          push({ action: `${g.nom} (${c?.code ?? g.campagneId}) confiée à ${SUPERVISEURS[superviseurId] ?? superviseurId}`, cible: groupeId, lien: "/groupes", pour: ["dg", "dga", "superviseur"] })
        },
        creerCampagne: (c, quartiers) => {
          const n = get().campagnes.length + 1
          const id = `c-new${Date.now().toString(36)}`
          const couleur = PALETTE[n % PALETTE.length]
          const budgetUSD = quartiers.reduce((a, q) => a + q.budgetUSD, 0)
          const campagne: Campagne = { ...c, id, statut: "planifiee", couleur, budgetUSD }
          const gIds = [1, 2, 3].map((i) => `${id}-g${i}`)
          const cols = Math.ceil(Math.sqrt(quartiers.length * 1.6))
          const per = Math.round(c.objectifMenages / Math.max(1, quartiers.length))
          const zones: Zone[] = quartiers.map((q, i) => ({
            id: `${id}-z${i + 1}`, campagneId: id, nom: q.nom, type: "Quartier", statut: "preparation", objectifMenages: per, menagesRecenses: 0, adressesAttribuees: 0,
            groupeId: gIds[i % 3], budgetUSD: q.budgetUSD, commune: c.commune, gx: i % cols, gy: Math.floor(i / cols), majLe: new Date().toISOString(),
          }))
          set({
            campagnes: [campagne, ...get().campagnes],
            zones: [...get().zones, ...zones],
            groupes: [...get().groupes, ...gIds.map((g, i) => ({ id: g, nom: `Équipe ${"ABC"[i]}`, campagneId: id, superviseurId: c.superviseurId }))],
          })
          tracer({ categorie: "campagnes", action: `Campagne ${c.code} — ${c.nom} créée`, cible: id, apres: `${quartiers.length} quartiers · budget ${fmtUsd(budgetUSD)}`, lien: `/campagnes/${id}` })
          push({ action: `Campagne ${c.code} — ${c.nom} créée (${quartiers.length} quartiers, budget ${fmtUsd(budgetUSD)})`, cible: id, lien: `/campagnes/${id}`, pour: ["dg", "dgaf", "superviseur"] })
          return id
        },
        setBareme: (catId, montant) => {
          const cat = get().categories.find((x) => x.id === catId)
          set({ categories: get().categories.map((x) => (x.id === catId ? { ...x, montantUSD: montant } : x)) })
          if (cat && cat.montantUSD !== montant) tracer({ categorie: "baremes", action: `Barème ${cat.code} (${cat.libelle}) modifié`, cible: catId, avant: fmtUsd(cat.montantUSD, cat.montantUSD % 1 !== 0), apres: fmtUsd(montant, montant % 1 !== 0), lien: "/baremes" })
          if (cat) push({ action: `Barème ${cat.code} (${cat.libelle}) : ${cat.montantUSD} → ${montant} $US`, cible: catId, lien: "/baremes", pour: ["dg", "dga"] })
        },
        signalerAnomalie: (paiementId, texte) => {
          push({ action: `Anomalie signalée sur ${paiementId} : ${texte}`, cible: paiementId, lien: "/paie", pour: ["superviseur", "dgaf"] })
        },

        ajouterFormulaire: (f) => {
          const u = me()
          const id = `${f.source === "saisie" ? "SD" : "FP"}-${Date.now().toString(36).toUpperCase()}`
          // Les aperçus d’image sont conservés pour les 25 formulaires les plus récents (stockage local limité).
          const anciens = get().formulaires.map((x, i) => (i >= 24 && x.statut !== "a_valider" ? { ...x, image: undefined } : x))
          set({ formulaires: [{ ...f, id, statut: "a_valider", scanneLe: new Date().toISOString(), scannePar: u.agentId ?? u.id }, ...anciens] })
          push({
            action: f.source === "saisie" ? `Ménage ${id} recensé par saisie directe — à valider par le chef d’équipe` : `Formulaire papier ${id} scanné et digitalisé — à valider par le chef d’équipe`,
            cible: id,
            lien: "/formulaires",
            pour: ["chef_equipe"],
          })
          return id
        },
        validerFormulaire: (id, champs) => {
          const f = get().formulaires.find((x) => x.id === id)
          if (!f || f.statut === "valide") return
          set({
            formulaires: get().formulaires.map((x) => (x.id === id ? { ...x, champs, statut: "valide", traiteLe: new Date().toISOString(), traitePar: me().agentId ?? me().id, note: undefined } : x)),
            zones: get().zones.map((z) => (z.id === f.zoneId ? { ...z, menagesRecenses: z.menagesRecenses + 1, adressesAttribuees: z.adressesAttribuees + 1, majLe: new Date().toISOString() } : z)),
            agents: get().agents.map((a) => (a.id === f.agentId ? { ...a, fiches: a.fiches + 1 } : a)),
          })
          push({ action: `Formulaire ${id} validé par le chef d’équipe — ménage « ${champs.chefMenage} » soumis`, cible: id, lien: "/formulaires", pour: ["superviseur", "agent"] })
        },
        rejeterFormulaire: (id, texte) => {
          set({ formulaires: get().formulaires.map((x) => (x.id === id ? { ...x, statut: "rejete", note: texte, traiteLe: new Date().toISOString(), traitePar: me().agentId ?? me().id } : x)) })
          push({ action: `Formulaire ${id} rejeté : ${texte}`, cible: id, lien: "/formulaires", pour: ["agent"] })
        },
      }
    },
    {
      name: "onip-pilotage-demo-v1",
      storage: createJSONStorage(() => localStorage),
      version: 8,
      migrate: (persisted, version) => {
        let s = persisted as State
        // v8 : validation des lots par la DGA Finances, journal d’audit, devise et taux de change.
        // Données de démonstration régénérées ; préférences (profil, carte, menu) conservées.
        if (version < 8 && s) s = { ...s, ...createSeed(), enAttente: [], derniereSynchro: new Date().toISOString(), devise: s.devise ?? "USD", tauxCDF: TAUX_CDF_DEFAUT }
        return s
      },
      // La devise et le taux mémorisés s’appliquent dès le chargement.
      onRehydrateStorage: () => (s) => {
        if (s) appliquerDevise(s.devise ?? "USD", s.tauxCDF ?? TAUX_CDF_DEFAUT)
      },
    }
  )
)

export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useOnip.persist.onFinishHydration(cb),
    () => useOnip.persist.hasHydrated(),
    () => false
  )
}

export function useCurrentUser() {
  const userId = useOnip((s) => s.userId)
  return USERS.find((u) => u.id === userId) ?? USERS[1]
}

export function useNow() {
  const [now] = useState(Date.now)
  return now
}
