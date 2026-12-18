"use client";

import { useParams } from "next/navigation";
import SessionDetail from "@/components/history/SessionDetail";

/** Ancienne adresse du détail, conservée pour les liens existants. */
export default function HistorySessionPage() {
    const { sessionId } = useParams<{ sessionId: string }>();
    return <SessionDetail sessionId={Number(sessionId)} />;
}
