"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AuthProvider } from "@/context/AuthContext";
import { FeedbackProvider } from "@/context/FeedbackContext";
import { WorkoutSessionProvider } from "@/context/WorkoutSessionContext";
import { RestTimerProvider } from "@/context/RestTimerContext";
import { useAuth } from "@/hooks/useAuth";
import BottomNavbar, { isBottomNavHidden } from "@/components/BottomNavbar";
import InstallPrompt from "@/components/InstallPrompt";
import { watchStaleChunks } from "@/utils/chunk-reload.utils";
import OfflineSync from "@/components/OfflineSync";

function LayoutContent({ children }: { children: React.ReactNode }) {
    const { isAuthenticated } = useAuth();
    const pathname = usePathname();
    const withNav = isAuthenticated && !isBottomNavHidden(pathname);

    return (
        <div className={`app ${withNav ? "app--with-nav" : ""}`}>
            {children}
            {isAuthenticated && <BottomNavbar />}
            {isAuthenticated && <OfflineSync />}
            <InstallPrompt />
        </div>
    );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
            navigator.serviceWorker.register("/sw.js").catch(() => {});
        }
        return watchStaleChunks();
    }, []);

    return (
        <FeedbackProvider>
            <AuthProvider>
                <WorkoutSessionProvider>
                    <RestTimerProvider>
                        <LayoutContent>{children}</LayoutContent>
                    </RestTimerProvider>
                </WorkoutSessionProvider>
            </AuthProvider>
        </FeedbackProvider>
    );
}
