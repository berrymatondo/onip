"use client"

import { useParams } from "next/navigation"
import { AgentProfile } from "@/components/platform/agent-profile"

export default function View() {
  const { id } = useParams<{ id: string }>()
  return <AgentProfile agentId={id} />
}
