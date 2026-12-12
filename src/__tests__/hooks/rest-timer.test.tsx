import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { AuthContext, AuthContextType } from "@/context/AuthContext";
import { FeedbackContext, FeedbackContextType } from "@/context/FeedbackContext";
import { RestTimerProvider } from "@/context/RestTimerContext";
import { useRestTimer } from "@/hooks/useRestTimer";
import { User } from "@/types/user.types";
import { STORAGE_KEYS } from "@/utils/constants";

const auth = (user: User | null): AuthContextType => ({
    user,
    isAuthenticated: user !== null,
    isReady: true,
    login: async () => {},
    logout: async () => {},
    setUser: () => {},
    refreshUser: async () => {},
});

describe("RestTimerProvider", () => {
    const toast = vi.fn();
    const feedback = { toast, alert: vi.fn(), confirm: vi.fn(), prompt: vi.fn() } as unknown as FeedbackContextType;
    let authValue = auth({ id: "a" } as User);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <FeedbackContext.Provider value={feedback}>
            <AuthContext.Provider value={authValue}>
                <RestTimerProvider>{children}</RestTimerProvider>
            </AuthContext.Provider>
        </FeedbackContext.Provider>
    );

    beforeEach(() => {
        vi.useFakeTimers();
        toast.mockClear();
        authValue = auth({ id: "a" } as User);
        window.localStorage.clear();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("continue le décompte quand la page de l'exercice est quittée puis rouverte", () => {
        const { result, rerender } = renderHook(({ id }) => useRestTimer(id, 90), { wrapper, initialProps: { id: 1 } });
        act(() => result.current.start());
        expect(result.current.running).toBe(true);

        // Autre page (ici un autre exercice) pendant le repos, puis retour sur l'exercice.
        rerender({ id: 2 });
        expect(result.current.running).toBe(false);
        act(() => vi.advanceTimersByTime(30_000));
        rerender({ id: 1 });
        expect(result.current.running).toBe(true);
        expect(result.current.remaining).toBe(60);
    });

    it("alerte à la fin du repos, même hors de la page de l'exercice", () => {
        const { result } = renderHook(() => useRestTimer(1, 5), { wrapper });
        act(() => result.current.start());
        act(() => vi.advanceTimersByTime(5_000));
        expect(toast).toHaveBeenCalledWith("Repos terminé");
        expect(result.current.running).toBe(false);
        expect(window.localStorage.getItem(STORAGE_KEYS.restTimer)).toBeNull();
    });

    it("reprend le repos après rechargement, oublie un repos déjà terminé", () => {
        window.localStorage.setItem(STORAGE_KEYS.restTimer, JSON.stringify({ exerciseId: 1, durationSeconds: 90, endAt: Date.now() + 40_000 }));
        expect(renderHook(() => useRestTimer(1, 90), { wrapper }).result.current.remaining).toBe(40);

        window.localStorage.setItem(STORAGE_KEYS.restTimer, JSON.stringify({ exerciseId: 1, durationSeconds: 90, endAt: Date.now() - 1 }));
        expect(renderHook(() => useRestTimer(1, 90), { wrapper }).result.current.running).toBe(false);
        expect(toast).not.toHaveBeenCalled();
    });

    it("oublie le repos à la déconnexion", () => {
        const { result, rerender } = renderHook(() => useRestTimer(1, 90), { wrapper });
        act(() => result.current.start());
        window.localStorage.removeItem(STORAGE_KEYS.restTimer);
        authValue = auth(null);
        rerender();
        expect(result.current.running).toBe(false);
    });
});
