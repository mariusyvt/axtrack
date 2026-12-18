"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Loader from "@/components/Loader";
import SessionDetail from "@/components/history/SessionDetail";

/** Identifiant en paramètre : une seule page, disponible hors ligne pour n'importe quelle séance. */
function SessionFromQuery() {
    const id = Number(useSearchParams().get("id"));
    return <SessionDetail key={id} sessionId={id} />;
}

export default function HistorySessionQueryPage() {
    return (
        <Suspense fallback={<Loader />}>
            <SessionFromQuery />
        </Suspense>
    );
}
