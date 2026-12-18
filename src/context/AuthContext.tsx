"use client";

import { createContext, ReactNode, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/api/services/auth.service";
import { getMe } from "@/api/services/user.service";
import { setUnauthorizedHandler } from "@/api/config/api.config";
import { User } from "@/types/user.types";
import { clearAllCheckedSets, removeKey } from "@/utils/storage.utils";
import { STORAGE_KEYS } from "@/utils/constants";
import Loader from "@/components/Loader";
import { invalidateWorkoutsCache } from "@/hooks/useWorkouts";
import { invalidateCategoriesCache } from "@/hooks/useCategories";
import { useFeedback } from "@/hooks/useFeedback";
import { clearCache, getOfflineUser, setOfflineUser, writeCache } from "@/api/offline/cache";
import { clearOutbox, pendingCount } from "@/api/offline/queue";
import { flushOutbox } from "@/api/offline/sync";
import { resetOfflineWarmup } from "@/api/offline/prefetch";

export interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    isReady: boolean;
    /** À appeler après `POST /auth/signin` (avec l'utilisateur renvoyé) ; sinon recharge `/users/me`. */
    login: (user?: User) => Promise<void>;
    logout: () => Promise<void>;
    setUser: (user: User) => void;
    refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

const clearServiceWorkerCaches = () => {
    if (typeof caches === "undefined") return;
    caches.keys().then((keys) => keys.forEach((key) => caches.delete(key))).catch(() => {});
};

/** Utilisateur connecté : son cache hors ligne est utilisé (celui d'un autre compte est supprimé). */
const rememberOfflineUser = (user: User) => {
    const previous = getOfflineUser();
    if (previous && previous !== user.id) clearCache(previous);
    setOfflineUser(user.id);
    writeCache("/users/me", { status: "success", message: "", data: user });
};

/** Les modifications en attente sont gardées : elles seront envoyées à la prochaine connexion du même compte. */
const clearLocalData = () => {
    clearCache();
    setOfflineUser(null);
    resetOfflineWarmup();
    clearServiceWorkerCaches();
    clearAllCheckedSets();
    removeKey(STORAGE_KEYS.activeSession);
    removeKey(STORAGE_KEYS.restTimer);
    // Caches mémoire au niveau module : la déconnexion ne recharge pas la page.
    invalidateWorkoutsCache();
    invalidateCategoriesCache();
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const router = useRouter();
    const { confirm } = useFeedback();
    const [user, setUserState] = useState<User | null>(null);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        let active = true;
        getMe()
            .then((me) => {
                if (me) rememberOfflineUser(me);
                if (active) setUserState(me);
            })
            .finally(() => {
                if (active) setIsReady(true);
            });
        return () => {
            active = false;
        };
    }, []);

    // Toute réponse 401 d'un appel API : session expirée ou révoquée → retour à la connexion.
    useEffect(() => {
        setUnauthorizedHandler(() => {
            setUserState((current) => {
                if (current) clearLocalData();
                return null;
            });
            router.replace("/signin");
        });
        return () => setUnauthorizedHandler(null);
    }, [router]);

    const login = useCallback(async (signedInUser?: User) => {
        const me = signedInUser ?? (await getMe());
        if (me) rememberOfflineUser(me);
        setUserState(me);
    }, []);

    const logout = useCallback(async () => {
        if (!(await flushOutbox()) && pendingCount() > 0) {
            const ok = await confirm({
                title: "Modifications non envoyées",
                message:
                    "Certaines modifications n'ont pas encore pu être enregistrées. Elles seront perdues si vous vous déconnectez maintenant.",
                confirmLabel: "Se déconnecter",
                destructive: true,
            });
            if (!ok) return;
        }
        clearOutbox();
        try {
            await signOut();
        } catch {
            // la session est de toute façon abandonnée côté client
        }
        setUserState(null);
        clearLocalData();
        router.replace("/signin");
    }, [router, confirm]);

    const refreshUser = useCallback(async () => {
        const me = await getMe();
        if (me) {
            rememberOfflineUser(me);
            setUserState(me);
        }
    }, []);

    if (!isReady) return <Loader />;

    return (
        <AuthContext.Provider
            value={{
                user,
                isAuthenticated: user !== null,
                isReady,
                login,
                logout,
                setUser: setUserState,
                refreshUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};
