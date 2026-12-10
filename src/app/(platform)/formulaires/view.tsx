"use client"

import { useMemo, useRef, useState } from "react"
import { Camera, CheckCheck, ClipboardPen, FileText, ImageUp, Loader2, LocateFixed, MapPin, Plus, ScanLine, Send, ShieldAlert, Smartphone, Undo2, XCircle } from "lucide-react"
import { toast } from "sonner"
import { useOnip } from "@/lib/store"
import { agentName, can, useScope } from "@/lib/scope"
import { FORMULAIRE_CHAMPS, FORMULAIRE_STATUT, SEUIL_CONFIANCE } from "@/lib/referentiels"
import { reduireImage, useReseau } from "@/lib/offline"
import { fmtDate, fromNow, num, pct } from "@/lib/format"
import type { Formulaire, FormulaireChamp, FormulaireSource, FormulaireStatut } from "@/lib/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Empty, Kpi, PageHeader, Panel, Pill } from "@/components/platform/bits"

type Champs = Record<FormulaireChamp, string>
type Confiance = Record<FormulaireChamp, number>
type Position = NonNullable<Formulaire["position"]>

const estSaisie = (f: Pick<Formulaire, "source">) => f.source === "saisie"
const aujourdhui = () => new Date().toISOString().slice(0, 10)
const CONFIANCE_SAISIE = Object.fromEntries(FORMULAIRE_CHAMPS.map((c) => [c.id, 1])) as Confiance
const champsVides = (garder?: Partial<Champs>): Champs => ({ ...(Object.fromEntries(FORMULAIRE_CHAMPS.map((c) => [c.id, ""])) as Champs), dateCollecte: aujourdhui(), ...garder })

/** Contrôles de cohérence d’une fiche avant envoi ou validation ; renvoie le premier problème trouvé. */
function controler(c: Champs): string | null {
  const taille = Number(c.tailleMenage)
  if (!c.chefMenage.trim()) return "Nom du chef de ménage obligatoire"
  if (!c.sexeChef) return "Sexe du chef de ménage obligatoire"
  if (!c.avenue.trim() || !c.numero.trim()) return "Adresse incomplète (avenue et n° de parcelle)"
  if (!Number.isInteger(taille) || taille < 1 || taille > 40) return "Taille du ménage invalide (1 à 40)"
  if (c.telephone.trim() && c.telephone.replace(/\D/g, "").length < 9) return "Téléphone incomplet (format +243 XX XXX XXXX)"
  if (!c.typeLogement) return "Type de logement obligatoire"
  if (!c.dateCollecte || c.dateCollecte > aujourdhui()) return "Date de collecte invalide (pas de date future)"
  return null
}

const NOMS = ["Kabongo", "Mukendi", "Tshibangu", "Ilunga", "Nsimba", "Makiese", "Kalonji", "Mbuyi", "Ndaya", "Lusamba"]
const PRENOMS = ["Grâce", "Josué", "Ruth", "Trésor", "Dorcas", "Espoir", "Prisca", "Fiston"]
const AVENUES = ["Av. Kasa-Vubu", "Av. de l’Université", "Av. Kianza", "Av. Bongolo", "Av. Lumbu", "Av. Nzolana"]
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

type Lecture = { champs: Champs; confiance: Confiance; lu: boolean; motif?: string }

/** Formulaire vide à saisir à la main (lecture impossible : hors ligne, moteur indisponible, photo illisible). */
function aSaisir(motif: string): Lecture {
  const champs = Object.fromEntries(FORMULAIRE_CHAMPS.map((c) => [c.id, ""])) as Champs
  champs.dateCollecte = new Date().toISOString().slice(0, 10)
  const confiance = Object.fromEntries(FORMULAIRE_CHAMPS.map((c) => [c.id, 0])) as Confiance
  return { champs, confiance, lu: false, motif }
}

/**
 * Reconnaissance du formulaire papier.
 * Photo réelle : OCR libre et gratuit exécuté dans le navigateur (Tesseract.js, voir lib/ocr.ts).
 * Sans photo (« formulaire d’exemple ») : valeurs simulées pour la démonstration.
 */
async function reconnaitre(image?: string, onProgress?: (p: number) => void): Promise<Lecture> {
  if (image) {
    try {
      const { lireFormulaire } = await import("@/lib/ocr")
      const r = await lireFormulaire(image, onProgress)
      if (r.trouves === 0) return aSaisir("Aucun champ de la fiche n’a été reconnu (photo floue, de travers ou mal éclairée ?). Reprenez la photo ou recopiez les champs.")
      const base = aSaisir("").champs
      return { champs: { ...base, ...Object.fromEntries(Object.entries(r.champs).filter(([, v]) => v)) }, confiance: r.confiance, lu: true }
    } catch {
      return aSaisir(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "Hors connexion : le moteur de lecture n’a pas encore été téléchargé sur cet appareil. Recopiez les champs en vous aidant de la photo."
          : "La lecture automatique a échoué. Recopiez les champs en vous aidant de la photo.",
      )
    }
  }
  await new Promise((r) => setTimeout(r, 1400))
  const champs: Champs = {
    chefMenage: `${pick(NOMS)} ${pick(NOMS)} ${pick(PRENOMS)}`,
    sexeChef: Math.random() < 0.4 ? "F" : "M",
    avenue: pick(AVENUES),
    numero: String(1 + Math.floor(Math.random() * 200)),
    tailleMenage: String(2 + Math.floor(Math.random() * 9)),
    telephone: `+243 ${pick(["81", "84", "97", "99"])} ${100 + Math.floor(Math.random() * 899)} ${1000 + Math.floor(Math.random() * 8999)}`,
    typeLogement: pick(["Maison individuelle", "Parcelle partagée", "Appartement", "Habitat précaire"]),
    dateCollecte: new Date().toISOString().slice(0, 10),
  }
  const confiance = Object.fromEntries(Object.keys(champs).map((k) => [k, Math.round((Math.random() < 0.2 ? 0.5 + Math.random() * 0.28 : 0.82 + Math.random() * 0.17) * 100) / 100])) as Confiance
  return { champs, confiance, lu: true }
}

export default function View() {
  const { user, formulaires, agents, zones, me } = useScope()
  const [statut, setStatut] = useState<FormulaireStatut>(user.role === "agent" ? "a_valider" : "a_valider")
  const [scan, setScan] = useState(false)
  const [saisie, setSaisie] = useState(false)
  const [source, setSource] = useState<FormulaireSource | "tous">("tous")
  const [sel, setSel] = useState<Formulaire | null>(null)
  const chef = can(user, "validerFormulaire")
  const collecte = can(user, "scannerFormulaire") && !!me
  const parSource = useMemo(() => formulaires.filter((f) => source === "tous" || (source === "saisie") === estSaisie(f)), [formulaires, source])
  const list = useMemo(() => parSource.filter((f) => f.statut === statut).sort((a, b) => b.scanneLe.localeCompare(a.scanneLe)), [parSource, statut])
  const n = (s: FormulaireStatut) => parSource.filter((f) => f.statut === s).length
  const ag = (id: string) => agents.find((a) => a.id === id)
  const scans = formulaires.filter((f) => !estSaisie(f))
  const nSaisies = formulaires.length - scans.length
  const fiabilite = scans.length ? scans.reduce((s, f) => s + Object.values(f.confiance).filter((c) => c >= SEUIL_CONFIANCE).length / 8, 0) / scans.length : 0

  return (
    <>
      <PageHeader
        eyebrow="Pilotage"
        title="Recensement des ménages"
        description={
          chef
            ? "Vos agents recensent les ménages directement dans l’application ou sur fiche papier scannée. Vérifiez chaque fiche, corrigez si besoin, puis validez pour soumettre les données."
            : user.role === "agent"
              ? "Recensez chaque ménage directement dans l’application, ou scannez la fiche papier remplie sur le terrain. Votre chef d’équipe valide chaque fiche avant la soumission des données."
              : "Suivi des ménages recensés (saisie directe ou fiche papier scannée), validés par les chefs d’équipe avant soumission des données."
        }
        actions={
          collecte ? (
            <div className="flex flex-wrap gap-2">
              <Button size="lg" variant="outline" className="rounded-xl" onClick={() => setScan(true)}>
                <ScanLine /> Scanner une fiche papier
              </Button>
              <Button size="lg" className="rounded-xl bg-brand-navy text-white hover:bg-brand-navy/90 dark:bg-sky-400 dark:text-brand-deep" onClick={() => setSaisie(true)}>
                <Plus /> Recenser un ménage
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi icon={ShieldAlert} label="À valider" value={n("a_valider")} hint={chef ? "En attente de votre validation" : "Chez le chef d’équipe"} accent="bg-amber-500" />
        <Kpi icon={CheckCheck} label="Validés et soumis" value={n("valide")} hint="Ménages intégrés à l’avancement des zones" accent="bg-emerald-600" />
        <Kpi icon={XCircle} label="Rejetés" value={n("rejete")} hint="À reprendre auprès du ménage" accent="bg-brand-red" />
        <Kpi icon={ClipboardPen} label="Saisies directes" value={nSaisies} hint={scans.length ? `${num(scans.length)} fiche(s) papier scannée(s) · lecture fiable ${pct(fiabilite)}` : "Aucune fiche papier scannée"} accent="bg-brand-navy" />
      </div>

      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 rounded-xl border bg-muted/40 p-1">
            {(["a_valider", "valide", "rejete"] as const).map((s) => (
              <button key={s} onClick={() => setStatut(s)} className={cn("rounded-lg px-3 py-1 text-xs font-medium", statut === s ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {FORMULAIRE_STATUT[s].label} <span className="ml-1 font-mono opacity-70">{n(s)}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-xl border bg-muted/40 p-1" aria-label="Mode de collecte">
            {([["tous", "Tous"], ["saisie", "Saisie directe"], ["scan", "Papier scanné"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setSource(k)} className={cn("rounded-lg px-3 py-1 text-xs font-medium", source === k ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <Empty icon={FileText} title="Aucune fiche" text={statut === "a_valider" ? "Aucune fiche en attente de validation." : "Rien à afficher dans cette catégorie."} />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {list.map((f) => (
              <CarteFormulaire key={f.id} f={f} agent={ag(f.agentId)} zone={zones.find((z) => z.id === f.zoneId)?.nom} chef={chef} onOpen={() => setSel(f)} />
            ))}
          </div>
        )}
      </Panel>

      {scan && me && <ScanDialog onClose={() => setScan(false)} />}
      {saisie && me && <SaisieDialog onClose={() => setSaisie(false)} />}
      {sel && <Revue key={sel.id} f={sel} onClose={() => setSel(null)} />}
    </>
  )
}

/** Rendu « papier » du formulaire (quand aucune image n’a été conservée). */
function Papier({ champs, className }: { champs: Champs; className?: string }) {
  return (
    <div className={cn("rounded-lg border border-[#d9d2bd] bg-[#fbf8ef] p-3 text-[13px] sm:p-5 leading-7 text-[#2b3a67] shadow-inner", className)}>
      <div className="mb-2 flex items-center justify-between border-b-2 border-[#2b3a67]/40 pb-2">
        <span className="text-[11px] font-bold tracking-wider uppercase">ONIP · Fiche de recensement du ménage</span>
        <span className="rounded border border-[#2b3a67]/40 px-1.5 font-mono text-[10px]">N° {champs.numero}</span>
      </div>
      {FORMULAIRE_CHAMPS.map((c) => (
        <div key={c.id} className="grid grid-cols-[112px_1fr] items-baseline gap-2 sm:grid-cols-[150px_1fr] border-b border-dotted border-[#2b3a67]/30">
          <span className="truncate text-[11px] opacity-70">{c.label}</span>
          <span className="truncate font-[cursive] text-[15px] italic">{c.id === "sexeChef" ? (champs[c.id] === "F" ? "Femme" : "Homme") : champs[c.id]}</span>
        </div>
      ))}
      <div className="mt-3 flex justify-end text-[10px] opacity-60">Signature de l’agent : ______________</div>
    </div>
  )
}

/** Rendu « écran » d’une fiche saisie directement dans l’application. */
function Numerique({ champs, position, className }: { champs: Champs; position?: Position; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card text-[13px] shadow-sm", className)}>
      <div className="flex items-center justify-between bg-brand-navy px-4 py-2.5 text-white dark:bg-sky-900">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase"><Smartphone className="size-3.5" /> Saisie directe · ONIP</span>
        <span className="rounded bg-white/15 px-1.5 font-mono text-[10px]">N° {champs.numero || "—"}</span>
      </div>
      <div className="divide-y px-4">
        {FORMULAIRE_CHAMPS.map((c) => (
          <div key={c.id} className="grid grid-cols-[112px_1fr] items-baseline gap-2 sm:grid-cols-[150px_1fr] py-1.5">
            <span className="truncate text-[11px] text-muted-foreground">{c.label}</span>
            <span className="truncate font-medium">{c.id === "sexeChef" ? (champs[c.id] === "F" ? "Femme" : champs[c.id] === "M" ? "Homme" : "—") : champs[c.id] || "—"}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5 border-t bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
        <MapPin className="size-3.5" />
        {position ? `Position relevée : ${position.lat.toFixed(5)}, ${position.lng.toFixed(5)} (± ${num(position.precision)} m)` : "Sans position GPS"}
      </div>
    </div>
  )
}

/** Aperçu en grand : écran de saisie directe, image scannée si disponible, sinon rendu « papier ». */
function Apercu({ f }: { f: Pick<Formulaire, "image" | "champs" | "id" | "source" | "position"> }) {
  if (estSaisie(f)) return <Numerique champs={f.champs} position={f.position} />
  if (f.image) return <ImageScan src={f.image} alt={`Scan du formulaire ${f.id}`} />
  return <Papier champs={f.champs} />
}

/** Photo de la fiche : réduite sur téléphone pour laisser la place aux champs, agrandie d’un toucher. */
function ImageScan({ src, alt }: { src: string; alt: string }) {
  const [grand, setGrand] = useState(false)
  return (
    <button type="button" onClick={() => setGrand((g) => !g)} className="group relative block w-full" aria-label={grand ? "Réduire la photo" : "Agrandir la photo"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className={cn("w-full rounded-lg border object-contain", grand ? "max-h-none" : "max-h-[34dvh] sm:max-h-[460px]")} />
      <span className="absolute right-2 bottom-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white sm:hidden">{grand ? "Réduire" : "Agrandir"}</span>
    </button>
  )
}

/** Vignette du scan : image recadrée, ou rendu papier réduit à l’échelle (sans réflow du texte). */
function Vignette({ f }: { f: Formulaire }) {
  return (
    <div className="relative h-36 overflow-hidden rounded-t-2xl border-b bg-muted/40">
      {estSaisie(f) ? (
        <div className="absolute top-3 left-1/2 w-[440px] origin-top -translate-x-1/2 scale-[0.62]">
          <Numerique champs={f.champs} position={f.position} className="shadow-md" />
        </div>
      ) : f.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={f.image} alt={`Scan du formulaire ${f.id}`} className="size-full object-cover object-top" />
      ) : (
        <div className="absolute top-3 left-1/2 w-[440px] origin-top -translate-x-1/2 scale-[0.62] rotate-[-1.2deg]">
          <Papier champs={f.champs} className="shadow-md" />
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-card to-transparent" />
      <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-card/90 px-2 py-0.5 text-[10px] font-medium shadow-sm backdrop-blur">
        {estSaisie(f) ? <><ClipboardPen className="size-3" /> Saisie directe</> : <><ScanLine className="size-3" /> Papier scanné</>}
      </span>
    </div>
  )
}

function CarteFormulaire({ f, agent, zone, chef, onOpen }: { f: Formulaire; agent?: { prenom: string; nom: string }; zone?: string; chef: boolean; onOpen: () => void }) {
  const doutes = FORMULAIRE_CHAMPS.filter((c) => f.confiance[c.id] < SEUIL_CONFIANCE)
  const fiables = FORMULAIRE_CHAMPS.length - doutes.length
  return (
    <div className="card-elevated group flex flex-col overflow-hidden transition-transform hover:-translate-y-0.5">
      <button type="button" onClick={onOpen} className="text-left" aria-label={`Ouvrir le formulaire ${f.id}`}>
        <Vignette f={f} />
      </button>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-heading text-base font-semibold">{f.champs.chefMenage}</div>
            <div className="truncate text-xs text-muted-foreground">{f.champs.avenue} n° {f.champs.numero} · {zone}</div>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{f.id}</span>
        </div>

        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-2.5 text-center text-xs">
          <div>
            <dt className="text-[10px] text-muted-foreground">Ménage</dt>
            <dd className="font-semibold">{f.champs.tailleMenage} pers.</dd>
          </div>
          <div>
            <dt className="text-[10px] text-muted-foreground">Chef</dt>
            <dd className="font-semibold">{f.champs.sexeChef === "F" ? "Femme" : "Homme"}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-muted-foreground">Collecte</dt>
            <dd className="font-semibold">{f.champs.dateCollecte ? fmtDate(f.champs.dateCollecte, "d MMM") : "—"}</dd>
          </div>
        </dl>

        {estSaisie(f) ? (
          <div className="text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Saisie directe dans l’application</span>
              <span className={cn("flex items-center gap-1 font-medium", f.position ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground")}>
                <MapPin className="size-3" /> {f.position ? `GPS ± ${num(f.position.precision)} m` : "Sans GPS"}
              </span>
            </div>
            {f.statut === "rejete" && f.note && <p className="mt-1.5 line-clamp-2 text-brand-red">Motif : {f.note}</p>}
          </div>
        ) : (
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Lecture automatique</span>
            <span className={cn("font-medium", doutes.length ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-400")}>
              {fiables}/{FORMULAIRE_CHAMPS.length} champs fiables
            </span>
          </div>
          <div className="flex gap-0.5">
            {FORMULAIRE_CHAMPS.map((c) => (
              <span key={c.id} title={`${c.label} : ${pct(f.confiance[c.id])}`} className={cn("h-1.5 flex-1 rounded-full", f.confiance[c.id] < SEUIL_CONFIANCE ? "bg-amber-500" : "bg-emerald-500")} />
            ))}
          </div>
          {doutes.length > 0 && f.statut === "a_valider" && (
            <p className="mt-1.5 line-clamp-2 text-[11px] text-amber-800 dark:text-amber-300">À vérifier : {doutes.map((c) => c.label.toLowerCase()).join(", ")}</p>
          )}
          {f.statut === "rejete" && f.note && <p className="mt-1.5 line-clamp-2 text-[11px] text-brand-red">Motif : {f.note}</p>}
        </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3">
          <div className="min-w-0 text-[11px] text-muted-foreground">
            <span className="block truncate">Par <b className="font-medium text-foreground">{agent ? `${agent.prenom} ${agent.nom}` : f.agentId}</b></span>
            <span>{fromNow(f.scanneLe)}</span>
          </div>
          {f.statut === "a_valider" && chef ? (
            <Button size="sm" className="rounded-lg" onClick={onOpen}><CheckCheck /> Vérifier</Button>
          ) : (
            <div className="flex items-center gap-2">
              <Pill tone={FORMULAIRE_STATUT[f.statut].tone} className="px-2 text-[10px]">{FORMULAIRE_STATUT[f.statut].label}</Pill>
              <Button size="sm" variant="ghost" className="rounded-lg" onClick={onOpen}>Ouvrir</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ScanDialog({ onClose }: { onClose: () => void }) {
  const { user, me, agents, zones } = useScope()
  const ajouter = useOnip((s) => s.ajouterFormulaire)
  const reseau = useReseau()
  const input = useRef<HTMLInputElement>(null)
  const [etape, setEtape] = useState<"capture" | "lecture" | "revue">("capture")
  const [image, setImage] = useState<string | undefined>()
  const [champs, setChamps] = useState<Champs | null>(null)
  const [confiance, setConfiance] = useState<Confiance | null>(null)
  const equipe = agents.filter((a) => a.groupeId === me?.groupeId && a.statut === "actif")
  const [agentId, setAgentId] = useState(me?.id ?? "")
  const zEquipe = zones.filter((z) => z.groupeId === me?.groupeId)
  const [zoneId, setZoneId] = useState(me?.zoneId && zEquipe.some((z) => z.id === me.zoneId) ? me.zoneId : zEquipe[0]?.id ?? "")

  const [motif, setMotif] = useState<string | undefined>()
  const [progres, setProgres] = useState(0)
  const lancer = async (file?: File) => {
    let lecture: string | undefined
    if (file) {
      try {
        setImage(await reduireImage(file, 900, 0.65)) // version stockée (légère)
        lecture = await reduireImage(file, 1600, 0.85) // version lue (plus nette pour l’écriture manuscrite)
      } catch {
        toast.error("Image illisible")
        return
      }
    }
    setEtape("lecture")
    setProgres(0)
    const r = await reconnaitre(lecture, setProgres)
    setChamps(r.champs)
    setConfiance(r.confiance)
    setMotif(r.motif)
    setEtape("revue")
  }
  const doutes = confiance ? FORMULAIRE_CHAMPS.filter((c) => confiance[c.id] < SEUIL_CONFIANCE) : []
  const erreurScan = champs ? controler(champs) : null

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent plein className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ScanLine className="size-4" /> Scanner un formulaire papier</DialogTitle>
          <DialogDescription>
            Photographiez la fiche à plat, bien éclairée. Le formulaire est digitalisé et pré-rempli ; vérifiez les champs signalés puis envoyez-le au chef d’équipe.
            {reseau === "hors_ligne" && " Hors connexion : le formulaire est conservé sur l’appareil et synchronisé au retour du réseau."}
          </DialogDescription>
        </DialogHeader>
        <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => lancer(e.target.files?.[0])} />

        {etape === "capture" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button onClick={() => input.current?.click()} className="grid place-items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-sm text-muted-foreground hover:border-brand-azure/50 hover:bg-muted/40 sm:p-10">
              <Camera className="size-8" /> Prendre une photo / choisir une image
              <span className="text-[11px]">L’image est réduite sur l’appareil avant stockage.</span>
            </button>
            <button onClick={() => lancer()} className="grid place-items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-sm text-muted-foreground hover:border-brand-azure/50 hover:bg-muted/40 sm:p-10">
              <ImageUp className="size-8" /> Utiliser un formulaire d’exemple
              <span className="text-[11px]">Démonstration sans appareil photo.</span>
            </button>
          </div>
        )}

        {etape === "lecture" && (
          <div className="grid place-items-center gap-3 py-14 text-sm text-muted-foreground">
            <Loader2 className="size-8 animate-spin text-brand-azure" />
            {image ? (progres < 0.3 ? "Préparation du moteur de lecture (téléchargé une seule fois)…" : "Lecture des champs de la fiche…") : "Digitalisation : redressement de l’image, lecture des champs…"}
            {image && (
              <div className="h-1.5 w-56 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand-azure transition-[width]" style={{ width: `${Math.round(progres * 100)}%` }} />
              </div>
            )}
          </div>
        )}

        {etape === "revue" && champs && confiance && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Apercu f={{ id: "nouveau", image, champs }} />
            <div className="space-y-3">
              {motif && (
                <p className="rounded-lg bg-sky-500/10 px-3 py-2 text-xs text-sky-800 dark:text-sky-300">{motif}</p>
              )}
              {!motif && doutes.length > 0 && (
                <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  {doutes.length} champ(s) lu(s) avec une faible confiance : vérifiez-les avec la fiche papier.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {user.role === "chef_equipe" && (
                  <div className="space-y-1">
                    <Label className="text-xs">Agent recenseur</Label>
                    <Select value={agentId} onValueChange={setAgentId}>
                      <SelectTrigger size="sm" className="w-full max-sm:h-10 max-sm:text-base"><SelectValue /></SelectTrigger>
                      <SelectContent>{equipe.map((a) => <SelectItem key={a.id} value={a.id}>{a.prenom} {a.nom}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                )}
                <div className={cn("space-y-1", user.role !== "chef_equipe" && "col-span-2")}>
                  <Label className="text-xs">Quartier</Label>
                  <Select value={zoneId} onValueChange={setZoneId}>
                    <SelectTrigger size="sm" className="w-full max-sm:h-10 max-sm:text-base"><SelectValue /></SelectTrigger>
                    <SelectContent>{zEquipe.map((z) => <SelectItem key={z.id} value={z.id}>{z.nom}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <ChampsForm champs={champs} confiance={confiance} onChange={setChamps} />
              {erreurScan && <p className="text-xs text-brand-red">{erreurScan}</p>}
            </div>
          </div>
        )}
        <DialogFooter className="max-sm:flex-row">
          {etape === "revue" && <Button variant="outline" onClick={() => { setEtape("capture"); setImage(undefined) }}><Undo2 /> <span className="sm:hidden">Reprendre</span><span className="max-sm:hidden">Reprendre la photo</span></Button>}
          <Button
            className="max-sm:flex-1"
            disabled={etape !== "revue" || !zoneId || !!erreurScan}
            onClick={() => {
              const z = zones.find((x) => x.id === zoneId)!
              const id = ajouter({ source: "scan", agentId, campagneId: z.campagneId, zoneId, groupeId: me!.groupeId, image, champs: champs!, confiance: confiance! })
              toast.success(`Formulaire ${id} envoyé au chef d’équipe`, { description: reseau === "hors_ligne" ? "Enregistré hors connexion — synchronisation au retour du réseau." : `${champs!.chefMenage} · ${z.nom}` })
              onClose()
            }}
          >
            <Send /> Envoyer pour validation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Recensement direct d’un ménage dans l’application (sans fiche papier).
 * La fiche suit le même circuit que les scans : validation par le chef d’équipe avant soumission.
 */
function SaisieDialog({ onClose }: { onClose: () => void }) {
  const { user, me, agents, zones } = useScope()
  const ajouter = useOnip((s) => s.ajouterFormulaire)
  const reseau = useReseau()
  const equipe = agents.filter((a) => a.groupeId === me?.groupeId && a.statut === "actif")
  const zEquipe = zones.filter((z) => z.groupeId === me?.groupeId)
  const [agentId, setAgentId] = useState(me?.id ?? "")
  const [zoneId, setZoneId] = useState(me?.zoneId && zEquipe.some((z) => z.id === me.zoneId) ? me.zoneId : zEquipe[0]?.id ?? "")
  const [champs, setChamps] = useState<Champs>(() => champsVides())
  const [position, setPosition] = useState<Position | undefined>()
  const [gps, setGps] = useState<"inactif" | "recherche" | "erreur">("inactif")
  const [essai, setEssai] = useState(false)
  const [compteur, setCompteur] = useState(0)
  const erreur = controler(champs)

  const relever = () => {
    if (!("geolocation" in navigator)) return setGps("erreur")
    setGps("recherche")
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPosition({ lat: p.coords.latitude, lng: p.coords.longitude, precision: Math.round(p.coords.accuracy) })
        setGps("inactif")
      },
      () => setGps("erreur"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  const envoyer = (suivant: boolean) => {
    setEssai(true)
    if (erreur || !zoneId) return
    const z = zones.find((x) => x.id === zoneId)!
    const id = ajouter({ source: "saisie", agentId, campagneId: z.campagneId, zoneId, groupeId: me!.groupeId, champs, confiance: CONFIANCE_SAISIE, position })
    toast.success(`Ménage ${id} envoyé au chef d’équipe`, { description: reseau === "hors_ligne" ? "Enregistré hors connexion — synchronisation au retour du réseau." : `${champs.chefMenage} · ${z.nom}` })
    if (!suivant) return onClose()
    // Ménage suivant : même quartier, même avenue (le recensement avance rue par rue).
    setChamps(champsVides({ avenue: champs.avenue }))
    setPosition(undefined)
    setEssai(false)
    setCompteur((n) => n + 1)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent plein className="sm:max-h-[92vh] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ClipboardPen className="size-4" /> Recenser un ménage</DialogTitle>
          <DialogDescription>
            Saisissez la fiche directement auprès du ménage, puis envoyez-la au chef d’équipe pour validation.
            {reseau === "hors_ligne" && " Hors connexion : la fiche est conservée sur l’appareil et synchronisée au retour du réseau."}
            {compteur > 0 && ` ${num(compteur)} ménage(s) envoyé(s) pendant cette session.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {user.role === "chef_equipe" && (
              <div className="space-y-1">
                <Label className="text-xs">Agent recenseur</Label>
                <Select value={agentId} onValueChange={setAgentId}>
                  <SelectTrigger size="sm" className="w-full max-sm:h-10 max-sm:text-base"><SelectValue /></SelectTrigger>
                  <SelectContent>{equipe.map((a) => <SelectItem key={a.id} value={a.id}>{a.prenom} {a.nom}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
            <div className={cn("space-y-1", user.role !== "chef_equipe" && "col-span-2")}>
              <Label className="text-xs">Quartier</Label>
              <Select value={zoneId} onValueChange={setZoneId}>
                <SelectTrigger size="sm" className="w-full max-sm:h-10 max-sm:text-base"><SelectValue placeholder="Choisir…" /></SelectTrigger>
                <SelectContent>{zEquipe.map((z) => <SelectItem key={z.id} value={z.id}>{z.nom}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <ChampsForm champs={champs} onChange={setChamps} />

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="size-3.5" />
              {position
                ? <>Position du domicile : <b className="font-mono font-medium text-foreground">{position.lat.toFixed(5)}, {position.lng.toFixed(5)}</b> (± {num(position.precision)} m)</>
                : gps === "erreur" ? "Position indisponible (GPS désactivé ou refusé) — facultatif." : "Position GPS du domicile (facultatif, recommandé)."}
            </span>
            <Button type="button" size="sm" variant="outline" className="rounded-lg" onClick={relever} disabled={gps === "recherche"}>
              {gps === "recherche" ? <Loader2 className="animate-spin" /> : <LocateFixed />} {position ? "Relever à nouveau" : "Relever la position"}
            </Button>
          </div>

          {essai && erreur && <p className="text-xs text-brand-red">{erreur}</p>}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={!zoneId} onClick={() => envoyer(true)}><Plus /> Envoyer et recenser le suivant</Button>
          <Button disabled={!zoneId} onClick={() => envoyer(false)}><Send /> Envoyer pour validation</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Champs de la fiche ; sans `confiance` (saisie directe), aucun indice de lecture n’est affiché. */
function ChampsForm({ champs, confiance, onChange, readOnly }: { champs: Champs; confiance?: Confiance; onChange: (c: Champs) => void; readOnly?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {FORMULAIRE_CHAMPS.map((c) => {
        const doute = !!confiance && confiance[c.id] < SEUIL_CONFIANCE
        const set = (v: string) => onChange({ ...champs, [c.id]: v })
        return (
          <div key={c.id} className={cn("space-y-1", (c.id === "chefMenage" || c.id === "typeLogement") && "col-span-2")}>
            <Label className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0">{c.label}</span>
              {confiance && <span className={cn("shrink-0 font-mono text-[10px] whitespace-nowrap", doute ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground")}>{doute ? "⚠ " : ""}{pct(confiance[c.id])}</span>}
            </Label>
            {c.type === "select" ? (
              <Select value={champs[c.id]} onValueChange={set} disabled={readOnly}>
                <SelectTrigger size="sm" className={cn("w-full max-sm:h-10 max-sm:text-base", doute && "border-amber-500 bg-amber-500/5")}><SelectValue placeholder="Choisir…" /></SelectTrigger>
                <SelectContent>{c.options!.map((o) => <SelectItem key={o} value={o}>{o === "F" ? "Femme" : o === "M" ? "Homme" : o}</SelectItem>)}</SelectContent>
              </Select>
            ) : (
              <Input
                value={champs[c.id]}
                readOnly={readOnly}
                type={c.type === "date" ? "date" : c.id === "telephone" ? "tel" : "text"}
                max={c.type === "date" ? aujourdhui() : undefined}
                placeholder={c.id === "telephone" ? "+243 XX XXX XXXX" : c.id === "avenue" ? "Av. …" : undefined}
                inputMode={c.type === "number" ? "numeric" : undefined}
                onChange={(e) => set(e.target.value)}
                className={cn("h-10 text-base sm:h-8 sm:text-xs", doute && "border-amber-500 bg-amber-500/5")}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

function Revue({ f, onClose }: { f: Formulaire; onClose: () => void }) {
  const { user, agents, zones } = useScope()
  const valider = useOnip((s) => s.validerFormulaire)
  const rejeter = useOnip((s) => s.rejeterFormulaire)
  const [champs, setChamps] = useState(f.champs)
  const [rejet, setRejet] = useState(false)
  const [note, setNote] = useState("")
  const peut = can(user, "validerFormulaire") && f.statut === "a_valider"
  const a = agents.find((x) => x.id === f.agentId)
  const modifies = FORMULAIRE_CHAMPS.filter((c) => champs[c.id] !== f.champs[c.id]).length
  const erreur = controler(champs)
  const direct = estSaisie(f)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent plein className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Fiche {f.id}</DialogTitle>
          <DialogDescription>
            {direct ? "Saisie" : "Scannée"} {fmtDate(f.scanneLe, "d MMM yyyy à HH:mm")} par {a ? agentName(a) : f.agentId} · {zones.find((z) => z.id === f.zoneId)?.nom} · {FORMULAIRE_STATUT[f.statut].label}
            {f.traiteLe && ` le ${fmtDate(f.traiteLe, "d MMM à HH:mm")}`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="mb-1.5 text-xs font-semibold">{direct ? "Saisie directe dans l’application" : "Scan du formulaire papier"}</div>
            <Apercu f={f} />
            {f.position && (
              <a href={`https://www.openstreetmap.org/?mlat=${f.position.lat}&mlon=${f.position.lng}#map=18/${f.position.lat}/${f.position.lng}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-brand-azure hover:underline">
                <MapPin className="size-3.5" /> Voir le domicile sur la carte
              </a>
            )}
          </div>
          <div className="space-y-3">
            <div className="text-xs font-semibold">{direct ? "Données saisies" : "Formulaire pré-rempli"} {peut && <span className="font-normal text-muted-foreground">— corrigez si nécessaire</span>}</div>
            <ChampsForm champs={champs} confiance={direct ? undefined : f.confiance} onChange={setChamps} readOnly={!peut} />
            {f.note && <p className="rounded-lg bg-brand-red/5 px-3 py-2 text-xs text-brand-red">Motif du rejet : {f.note}</p>}
            {erreur && peut && <p className="text-xs text-brand-red">{erreur}</p>}
            {rejet && <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Motif du rejet (ex. taille du ménage illisible, adresse incomplète…)" />}
          </div>
        </div>
        <DialogFooter className="max-sm:flex-row">
          <Button variant="outline" className="max-sm:hidden" onClick={onClose}>Fermer</Button>
          {peut &&
            (rejet ? (
              <Button variant="destructive" className="max-sm:flex-1" disabled={!note.trim()} onClick={() => { rejeter(f.id, note.trim()); toast("Formulaire rejeté — l’agent est notifié"); onClose() }}>
                Confirmer le rejet
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setRejet(true)}><XCircle /> Rejeter</Button>
                <Button
                  className="max-sm:flex-1"
                  disabled={!!erreur}
                  onClick={() => {
                    valider(f.id, champs)
                    toast.success("Formulaire validé — données soumises", { description: `${champs.chefMenage}${modifies ? ` · ${num(modifies)} champ(s) corrigé(s)` : ""}` })
                    onClose()
                  }}
                >
                  <CheckCheck /> Valider et soumettre
                </Button>
              </>
            ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
