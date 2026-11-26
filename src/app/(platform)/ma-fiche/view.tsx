"use client"

import { UserRound } from "lucide-react"
import { useCurrentUser } from "@/lib/store"
import { AgentProfile } from "@/components/platform/agent-profile"
import { Empty } from "@/components/platform/bits"

export default function View() {
  const user = useCurrentUser()
  if (!user.agentId) return <Empty icon={UserRound} title="Aucune fiche agent" text="Ce profil n’est pas rattaché à une fiche d’agent de terrain." />
  return <AgentProfile agentId={user.agentId} back={false} />
}
