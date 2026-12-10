import Link from "next/link"
import {
  ArrowRight, BarChart3, CheckCircle2, CircleDollarSign, FileDown, FileSignature, History, KeyRound, LayoutDashboard, Lock, Map as MapIcon,
  Network, ShieldCheck, Smartphone, Stamp, Sparkles, Users, Wallet, CheckCheck,
} from "lucide-react"
import { Logo } from "@/components/brand/logo"
import { PoweredBy } from "@/components/brand/powered-by"
import { Button } from "@/components/ui/button"
import { PersonaGrid } from "@/components/landing/persona-grid"
import { LivePreview } from "@/components/landing/live-preview"
import { LandingThemeToggle } from "@/components/landing/theme-toggle"

const MODULES = [
  {
    icon: LayoutDashboard,
    title: "Dashboard de pilotage",
    text: "Tableau de bord par campagne : indicateurs clés, évolution des résultats, écarts par rapport aux objectifs.",
    points: ["Vue campagne par campagne (commune, ville, province)", "Statut de chaque zone : en préparation, en cours, terminée", "Alertes : zones en retard, tablettes non synchronisées"],
    featured: true,
  },
  {
    icon: Users,
    title: "Ressources humaines",
    text: "Gestion et supervision des agents mobilisés dans chaque campagne.",
    points: ["Fiche agent : identité, fonction, affectation, équipement", "Groupes : équipes, zones, campagnes", "Productivité et suivi de la présence"],
  },
  {
    icon: Wallet,
    title: "Payroll multicanal",
    text: "Paie des personnes temporaires recrutées pour les opérations, avec l’historique complet des règlements.",
    points: ["Catégories de paiement et barèmes", "Payé / reste à payer en temps réel", "Mobile money (M-Pesa, Orange, Airtel, Afrimoney), banque et espèces"],
  },
]

const CIRCUIT = [
  { icon: FileSignature, who: "Superviseur", title: "Attestation", text: "Fin des travaux dans la zone, fiches de présence jointes." },
  { icon: CheckCheck, who: "DGA Finances", title: "Validation", text: "Contrôle du lot, renvoi avec une note motivée si besoin." },
  { icon: ShieldCheck, who: "DG", title: "Approbation", text: "Approbation des montants à payer." },
  { icon: Smartphone, who: "Personnes habilitées", title: "Paiement", text: "Exécuté hors plateforme : mobile money, banque ou espèces." },
  { icon: Stamp, who: "DGA chargée des Finances", title: "Confirmation", text: "Alimente le journal et actualise les montants payés." },
]

const TRUST = [
  { icon: Lock, title: "Habilitations par profil", text: "DG, DGA, DGA chargée des Finances, superviseur, chef d’équipe, agent : chacun voit son périmètre, et rien de plus." },
  { icon: History, title: "Journal d’activité", text: "Chaque changement de statut, validation et paiement est horodaté et attribué." },
  { icon: FileDown, title: "Exports multi-formats", text: "Rapports Excel, Word et PDF avec graphiques, données CSV et JSON." },
  { icon: Network, title: "Articulé avec l’existant", text: "Application terrain, RH interne, tablettes, FDSU : pas de double saisie." },
  { icon: KeyRound, title: "Séparation des tâches", text: "Celui qui atteste ne valide pas, celui qui valide n’approuve pas, celui qui approuve ne paie pas." },
  { icon: BarChart3, title: "Décision fondée sur les données", text: "Indicateurs consolidés pour le comité directeur et les partenaires." },
]

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <section className="relative overflow-hidden bg-brand-deep text-white">
        <div className="absolute inset-0 bg-grid-light mask-radial" />
        <div className="absolute inset-0 bg-contours opacity-70" />
        <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-brand-azure/30 blur-[120px]" />
        <div className="absolute top-24 right-0 size-[420px] rounded-full bg-brand-gold/10 blur-[120px]" />
        <div className="flag-stripe relative h-1 w-full" />

        <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
          <Logo tone="light" />
          <nav className="hidden items-center gap-8 text-sm text-white/70 md:flex">
            <a href="#modules" className="hover:text-white">Modules</a>
            <a href="#paie" className="hover:text-white">Circuit de paie</a>
            <a href="#profils" className="hover:text-white">Profils</a>
            <a href="#confiance" className="hover:text-white">Gouvernance</a>
          </nav>
          <div className="flex items-center gap-2">
            <LandingThemeToggle />
            <Button asChild className="h-9 rounded-xl bg-white px-4 text-brand-deep hover:bg-white/90">
              <Link href="#profils">Accéder</Link>
            </Button>
          </div>
        </header>

        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-5 pt-10 pb-24 md:px-8 lg:grid-cols-[1.1fr_1fr] lg:pt-16 lg:pb-32">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/80 backdrop-blur">
              <Sparkles className="size-3.5 text-brand-gold" />
              Office national d’identification de la population · RDC
            </div>
            <h1 className="font-heading text-4xl leading-[1.05] font-extrabold tracking-tight md:text-5xl xl:text-[3.9rem]">
              Chaque campagne d’adressage,
              <br />
              <span className="text-shine">pilotée zone par zone.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base text-white/70 md:text-lg">
              Le tableau de bord de la Direction générale pour suivre l’avancement des zones, superviser les agents de terrain et payer chacun d’eux,
              à temps, par mobile money, virement bancaire ou en espèces.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 rounded-xl bg-brand-gold px-6 text-base font-semibold text-brand-deep shadow-lg shadow-brand-gold/20 hover:bg-brand-gold/90">
                <Link href="#profils">
                  Explorer la plateforme <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-xl border-white/20 bg-white/5 px-6 text-base text-white hover:bg-white/10 hover:text-white">
                <Link href="#modules">Voir les modules</Link>
              </Button>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-6">
              {[
                ["3", "statuts de zone suivis"],
                ["5", "profils d’accès"],
                ["5", "formats d’export"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="font-heading text-3xl font-bold">{v}</dt>
                  <dd className="mt-1 text-xs text-white/50">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="lg:pl-6">
              <LivePreview />
          </div>
        </div>
      </section>

      <section id="modules" className="relative py-24">
        <div className="absolute inset-0 bg-dots opacity-40 mask-radial" />
        <div className="relative mx-auto max-w-7xl px-5 md:px-8">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <div className="text-xs font-semibold tracking-[0.25em] text-brand-azure uppercase">Trois composants, un outil</div>
            <h2 className="mt-3 text-3xl font-bold md:text-5xl">Dashboard, RH et Payroll</h2>
            <p className="mt-4 text-muted-foreground">Conçus à partir des besoins exprimés par la Direction générale : piloter chaque campagne et donner une lecture claire et fiable de la paie des agents.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {MODULES.map((m) => (
              <div key={m.title} className={`group relative overflow-hidden rounded-3xl border p-7 transition-all hover:-translate-y-1 hover:shadow-xl ${m.featured ? "bg-brand-deep text-white" : "bg-card"}`}>
                {m.featured && <div className="absolute inset-0 bg-contours opacity-70" />}
                <div className="relative">
                  <span className={`grid size-12 place-items-center rounded-2xl ${m.featured ? "bg-brand-gold text-brand-deep" : "bg-accent text-accent-foreground"}`}>
                    <m.icon className="size-6" />
                  </span>
                  <h3 className="mt-6 font-heading text-xl font-semibold">{m.title}</h3>
                  <p className={`mt-2 text-sm ${m.featured ? "text-white/70" : "text-muted-foreground"}`}>{m.text}</p>
                  <ul className="mt-5 space-y-2">
                    {m.points.map((p) => (
                      <li key={p} className={`flex gap-2 text-sm ${m.featured ? "text-white/80" : ""}`}>
                        <CheckCircle2 className={`mt-0.5 size-4 shrink-0 ${m.featured ? "text-brand-gold" : "text-brand-azure"}`} /> {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 rounded-3xl border bg-card p-5 sm:grid-cols-3">
            {[
              [MapIcon, "En préparation", "var(--series-4)", "Repérage, découpage, équipes affectées"],
              [MapIcon, "En cours", "var(--series-1)", "Recensement des ménages et attribution des adresses"],
              [MapIcon, "Terminée", "var(--series-3)", "Objectif atteint, zone clôturée"],
            ].map(([, l, c, d]) => (
              <div key={l as string} className="flex items-start gap-3 rounded-2xl p-3">
                <span className="mt-1 h-8 w-1.5 rounded-full" style={{ background: c as string }} />
                <div>
                  <div className="font-heading font-semibold">{l as string}</div>
                  <div className="text-xs text-muted-foreground">{d as string}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="paie" className="border-y bg-paper py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-14 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold tracking-[0.25em] text-brand-azure uppercase">Rémunération des agents</div>
              <h2 className="mt-3 text-3xl font-bold md:text-5xl">Un circuit de paie lisible et contrôlé</h2>
              <p className="mt-4 text-muted-foreground">Chaque semaine, un lot de paie par campagne suit cinq étapes, de l’attestation par le superviseur à la confirmation des paiements exécutés hors plateforme. À tout moment, la Direction sait ce qui a été payé et ce qui reste à payer.</p>
            </div>
            <CircleDollarSign className="hidden size-16 text-brand-azure/30 md:block" />
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {CIRCUIT.map((s, i) => (
              <div key={s.title} className="relative rounded-3xl border bg-card p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-brand-navy text-white dark:bg-sky-400 dark:text-brand-deep">
                    <s.icon className="size-5" />
                  </span>
                  <span className="font-mono text-3xl font-bold text-muted-foreground/30">0{i + 1}</span>
                </div>
                <div className="mt-5 text-[11px] font-semibold tracking-wider text-brand-azure uppercase">{s.who}</div>
                <h3 className="font-heading text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
                {i < 3 && <ArrowRight className="absolute top-1/2 -right-3.5 z-10 hidden size-5 -translate-y-1/2 rounded-full bg-paper text-muted-foreground md:block" />}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="profils" className="relative py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold tracking-[0.25em] text-brand-azure uppercase">Démonstration interactive</div>
              <h2 className="mt-3 text-3xl font-bold md:text-5xl">Entrez avec un profil</h2>
              <p className="mt-4 text-muted-foreground">Cinq profils, chacun son périmètre. Faites avancer un lot de paie de l’attestation au décaissement en changeant de profil à tout moment.</p>
            </div>
            <p className="max-w-xs text-xs text-muted-foreground">Données entièrement fictives, conservées uniquement dans votre navigateur. Aucune base de données.</p>
          </div>
          <PersonaGrid />
        </div>
      </section>

      <section id="confiance" className="relative overflow-hidden bg-brand-deep py-24 text-white">
        <div className="absolute inset-0 bg-grid-light opacity-70" />
        <div className="absolute top-0 left-1/2 size-[600px] -translate-x-1/2 rounded-full bg-brand-azure/20 blur-[140px]" />
        <div className="relative mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-14 max-w-2xl">
            <ShieldCheck className="mb-4 size-10 text-brand-gold" />
            <h2 className="text-3xl font-bold md:text-5xl">Gouvernance et traçabilité</h2>
            <p className="mt-4 text-white/60">Un outil de direction doit être fiable : contrôle d’accès, séparation des tâches et historique de chaque décision.</p>
          </div>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 md:grid-cols-2 lg:grid-cols-3">
            {TRUST.map((t) => (
              <div key={t.title} className="bg-brand-deep p-7 transition-colors hover:bg-white/[0.04]">
                <t.icon className="size-6 text-sky-300" />
                <h3 className="mt-4 font-heading text-lg font-semibold">{t.title}</h3>
                <p className="mt-2 text-sm text-white/55">{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24">
        <div className="mx-auto max-w-5xl px-5 md:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-azure to-brand-navy p-10 text-white md:p-16">
            <div className="absolute inset-0 bg-contours opacity-60" />
            <div className="flag-stripe absolute inset-x-0 bottom-0 h-1.5" />
            <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
              <div>
                <h2 className="text-3xl font-bold md:text-4xl">Prêt pour le lancement de mi-décembre</h2>
                <p className="mt-2 text-white/80">Explorez le tableau de bord avec le profil du Directeur Général Adjoint.</p>
              </div>
              <Button asChild size="lg" className="h-12 rounded-xl bg-white px-6 text-base text-brand-deep hover:bg-white/90">
                <Link href="/tableau-de-bord?as=u-dga">
                  Ouvrir le dashboard <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t bg-paper">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-8">
          <Logo />
          <p className="max-w-xl text-xs text-muted-foreground">
            Prototype de démonstration du tableau de bord de pilotage des campagnes d’adressage, préparé pour l’Office national d’identification de la population (RDC).
            Toutes les données affichées sont fictives.
          </p>
        </div>
        <div className="border-t">
          <div className="mx-auto flex max-w-7xl justify-center px-5 py-4 md:justify-end md:px-8">
            <PoweredBy />
          </div>
        </div>
      </footer>
    </div>
  )
}
