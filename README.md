# ONIP · Pilotage des campagnes d’adressage

Prototype du tableau de bord de la Direction générale de l’ONIP (RDC) : avancement des campagnes d’adressage par zone, RH des agents de terrain et paie mobile money.

```bash
npm install
npm run dev     # http://localhost:3000
```

Pas de base de données : un jeu de données fictif et déterministe (`src/lib/seed.ts`) est créé au premier chargement puis conservé dans le `localStorage` du navigateur (bouton ↺ dans l’en-tête pour réinitialiser).

## Profils

| Profil | Compte de démo | Périmètre |
|---|---|---|
| DG | `?as=u-dg` | National · approbation finale des lots de paie |
| DGA | `?as=u-dga` | National · campagnes, validation des lots, RH, barèmes |
| Superviseur | `?as=u-sup1` / `u-sup2` | Ses campagnes · statut des zones, attestation des présences |
| Agent terrain | `?as=u-ag1` / `u-ag2` | Espace personnel · zones, activité, paiements |

## Écrans

- `/tableau-de-bord` : vue par campagne, statut des zones (en préparation / en cours / terminée), activité, paie, alertes
- `/campagnes`, `/campagnes/[id]` : carte des zones, kanban des statuts, personnes, lots de paie
- `/zones`, `/agents`, `/agents/[id]`, `/groupes`, `/ma-fiche`
- `/paie` : circuit superviseur → DGA → DG → mobile money, échecs et relances
- `/baremes` : catégories de paiement et simulateur
- `/exports` : Excel, CSV, PDF et JSON pour chaque jeu de données
- `/interoperabilite`, `/journal`

Stack : Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, shadcn/ui (radix-nova), Recharts, Motion, Zustand.
