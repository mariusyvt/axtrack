"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { trackNavigation } from "@/utils/navigation.utils";

export default function PagesLayout({ children }: { children: React.ReactNode }) {
    const { isAuthenticated } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        trackNavigation(pathname);
    }, [pathname]);

    useEffect(() => {
        if (!isAuthenticated) router.replace("/signin");
    }, [isAuthenticated, router]);

    if (!isAuthenticated) return null;

    return <>{children}</>;
}
