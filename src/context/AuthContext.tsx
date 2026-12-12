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

const clearLocalData = () => {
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
    const [user, setUserState] = useState<User | null>(null);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        let active = true;
        getMe()
            .then((me) => {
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
        setUserState(me);
    }, []);

    const logout = useCallback(async () => {
        try {
            await signOut();
        } catch {
            // la session est de toute façon abandonnée côté client
        }
        setUserState(null);
        clearLocalData();
        router.replace("/signin");
    }, [router]);

    const refreshUser = useCallback(async () => {
        const me = await getMe();
        if (me) setUserState(me);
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
