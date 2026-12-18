import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetchJson } from "@/api/config/api.config";
import { clearCache, readCache, setOfflineUser, writeCache } from "@/api/offline/cache";
import { applyPending, enqueue, newTempId, readOutbox } from "@/api/offline/queue";
import { readCheckedSets, writeCheckedSets } from "@/utils/storage.utils";
import { flushOutbox, onOpDropped } from "@/api/offline/sync";
import { deleteSession, getSession } from "@/api/services/session.service";

const jsonResponse = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const exerciseBody = (weight: number) => ({
    status: "success",
    message: "",
    data: { id: 7, completed: false, sets: [{ id: 1, weight, reps: 10 }], drop_sets: [], supersets: [] },
});

const setWeight = (body: unknown) => (body as ReturnType<typeof exerciseBody>).data.sets[0].weight;

beforeEach(() => setOfflineUser("user-1"));

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("cache hors ligne", () => {
    it("est cloisonné par utilisateur et vidé à la déconnexion", () => {
        writeCache("/workouts", { data: [1] });
        setOfflineUser("user-2");
        expect(readCache("/workouts")).toBeUndefined();
        setOfflineUser("user-1");
        expect(readCache("/workouts")).toEqual({ data: [1] });
        clearCache();
        expect(readCache("/workouts")).toBeUndefined();
    });

    it("sert la dernière réponse connue quand le réseau ne répond pas", async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(200, { data: "frais" }));
        vi.stubGlobal("fetch", fetchMock);
        expect(await apiFetchJson("/workouts", { method: "GET" })).toEqual({ data: "frais" });

        fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
        expect(await apiFetchJson("/workouts", { method: "GET" })).toEqual({ data: "frais" });
    });

    it("propage les erreurs de l'API et oublie une ressource supprimée (404)", async () => {
        writeCache("/exercises/7", exerciseBody(50));
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(404, { message: "Exercice introuvable" })));
        await expect(apiFetchJson("/exercises/7", { method: "GET" })).rejects.toThrow("Exercice introuvable");
        expect(readCache("/exercises/7")).toBeUndefined();
    });
});

describe("file d'attente", () => {
    it("fusionne les modifications successives d'une même série et met le cache à jour", () => {
        writeCache("/exercises/7", exerciseBody(50));
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: 1, payload: { weight: 60 } });
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: 1, payload: { reps: 8 } });

        const ops = readOutbox();
        expect(ops).toHaveLength(1);
        expect(ops[0]).toMatchObject({ payload: { weight: 60, reps: 8 } });
        expect(readCache<ReturnType<typeof exerciseBody>>("/exercises/7")?.data.sets[0]).toMatchObject({
            weight: 60,
            reps: 8,
        });
    });

    it("réapplique les modifications en attente sur une réponse plus ancienne du serveur", () => {
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: 1, payload: { weight: 70 } });
        expect(setWeight(applyPending("/exercises/7", exerciseBody(50)))).toBe(70);
        expect(setWeight(applyPending("/exercises/8", exerciseBody(50)))).toBe(50);
    });
});

describe("synchronisation", () => {
    it("envoie les opérations dans l'ordre et vide la file", async () => {
        const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(200, {})));
        vi.stubGlobal("fetch", fetchMock);
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: 1, payload: { weight: 60 } });
        enqueue({
            type: "create-session",
            tempId: newTempId(),
            workoutId: 3,
            payload: {
                client_id: "c0a80101-0000-4000-8000-000000000000",
                duration_seconds: 60,
                total_weight: 0,
                volume: 0,
                difficulty: null,
                performed_at: "2026-01-01T00:00:00.000Z",
            },
        });

        expect(await flushOutbox()).toBe(true);
        expect(readOutbox()).toHaveLength(0);
        expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
            ["/exercises/7/sets/1", "PATCH"],
            ["/workouts/3/sessions", "POST"],
        ]);
    });

    it("garde la file sans réseau ou si le serveur échoue", async () => {
        vi.useFakeTimers();
        vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")));
        enqueue({ type: "patch-exercise", exerciseId: 7, payload: { completed: true } });
        expect(await flushOutbox()).toBe(false);

        vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(jsonResponse(503, {})));
        expect(await flushOutbox()).toBe(false);
        expect(readOutbox()).toHaveLength(1);
    });

    it("abandonne une opération refusée par l'API et prévient", async () => {
        const dropped = vi.fn();
        const unsubscribe = onOpDropped(dropped);
        vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(jsonResponse(404, { message: "Série introuvable" })));
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: 1, payload: { weight: 60 } });

        expect(await flushOutbox()).toBe(true);
        expect(readOutbox()).toHaveLength(0);
        expect(dropped).toHaveBeenCalledOnce();
        unsubscribe();
    });

    it("annule à l'écran une modification refusée : le cache repart des données du serveur", async () => {
        writeCache("/exercises/7", exerciseBody(50));
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: 1, payload: { weight: 60 } });
        expect(setWeight(readCache("/exercises/7"))).toBe(60);

        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(jsonResponse(400, { message: "Poids invalide" }))
            .mockResolvedValueOnce(jsonResponse(200, exerciseBody(50)));
        vi.stubGlobal("fetch", fetchMock);
        const reloaded: number[] = [];
        const unsubscribe = onOpDropped(async () => {
            reloaded.push(setWeight(await apiFetchJson("/exercises/7", { method: "GET" })));
        });
        expect(readCache("/exercises/7")).toBeDefined();
        await flushOutbox();
        unsubscribe();

        await vi.waitFor(() => expect(reloaded).toEqual([50]));
        expect(fetchMock.mock.calls[1][0]).toBe("/exercises/7");
    });
});

describe("cache dérivé", () => {
    it("met en cache chaque exercice d'une séance chargée", async () => {
        const exercise = exerciseBody(50).data;
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockResolvedValueOnce(
                    jsonResponse(200, { status: "success", message: "ok", data: { id: 3, exercises: [exercise] } }),
                ),
        );
        await apiFetchJson("/workouts/3", { method: "GET" });
        expect(readCache("/exercises/7")).toEqual({ status: "success", message: "ok", data: exercise });
    });
});

describe("changement de split", () => {
    it("active le split en cache et sert ses séances préchargées", () => {
        const split = (id: number, is_active: boolean) => ({ id, name: `S${id}`, is_active });
        writeCache("/splits", { status: "success", message: "", data: [split(1, true), split(2, false)] });
        writeCache("/workouts", { status: "success", message: "", data: [{ id: 10 }] });
        writeCache("/workouts?split_id=2", { status: "success", message: "", data: [{ id: 20 }] });

        enqueue({ type: "activate-split", splitId: 2, payload: { is_active: true } });

        expect(readCache<{ data: { id: number; is_active: boolean }[] }>("/splits")?.data).toEqual([
            { id: 2, name: "S2", is_active: true },
            { id: 1, name: "S1", is_active: false },
        ]);
        expect(readCache<{ data: { id: number }[] }>("/workouts")?.data).toEqual([{ id: 20 }]);
        expect(readOutbox()[0]).toMatchObject({ type: "activate-split", splitId: 2 });
    });
});

describe("ajout et suppression de séries", () => {
    type Rows = { data: { sets: { id: number; set_number: number; weight: number; reps: number }[] } };
    const twoSets = () => ({
        status: "success",
        message: "",
        data: {
            id: 7,
            completed: false,
            drop_set_enabled: false,
            sets: [
                { id: 1, set_number: 1, weight: 50, reps: 10 },
                { id: 2, set_number: 2, weight: 55, reps: 8 },
            ],
            drop_sets: [],
            supersets: [],
        },
    });
    const clientId = "3f1c2a4e-8b7d-4c3a-9f2e-1a2b3c4d5e6f";

    it("ajoute hors ligne, puis remplace l'identifiant temporaire partout une fois la série créée", async () => {
        writeCache("/exercises/7", twoSets());
        const tempId = newTempId();
        enqueue({ type: "add-set", exerciseId: 7, kind: "sets", tempId, payload: { client_id: clientId } });
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: tempId, payload: { reps: 12 } });
        writeCheckedSets(7, [1, tempId]);

        expect(readCache<Rows>("/exercises/7")?.data.sets[2]).toMatchObject({
            id: tempId,
            set_number: 3,
            weight: 55,
            reps: 12,
        });

        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(jsonResponse(201, { data: { id: 99 } }))
            .mockResolvedValueOnce(jsonResponse(200, {}));
        vi.stubGlobal("fetch", fetchMock);
        expect(await flushOutbox()).toBe(true);

        expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
            ["/exercises/7/sets", "POST"],
            ["/exercises/7/sets/99", "PATCH"],
        ]);
        expect(readCache<Rows>("/exercises/7")?.data.sets[2].id).toBe(99);
        expect(readCheckedSets(7)).toEqual([1, 99]);
    });

    it("annule un ajout pas encore envoyé quand la série est supprimée", () => {
        writeCache("/exercises/7", twoSets());
        const tempId = newTempId();
        enqueue({ type: "add-set", exerciseId: 7, kind: "sets", tempId, payload: { client_id: clientId } });
        enqueue({ type: "patch-set", exerciseId: 7, kind: "sets", setId: tempId, payload: { reps: 12 } });
        enqueue({ type: "delete-set", exerciseId: 7, kind: "sets", setId: tempId });

        expect(readOutbox()).toHaveLength(0);
        expect(readCache<Rows>("/exercises/7")?.data.sets).toHaveLength(2);
    });

    it("supprime hors ligne en renumérotant, et considère un 404 au renvoi comme déjà supprimé", async () => {
        writeCache("/exercises/7", twoSets());
        enqueue({ type: "delete-set", exerciseId: 7, kind: "sets", setId: 1 });
        expect(readCache<Rows>("/exercises/7")?.data.sets).toEqual([{ id: 2, set_number: 1, weight: 55, reps: 8 }]);

        vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(jsonResponse(404, { message: "Set not found" })));
        const dropped = vi.fn();
        const unsubscribe = onOpDropped(dropped);
        expect(await flushOutbox()).toBe(true);
        unsubscribe();
        expect(dropped).not.toHaveBeenCalled();
    });

    it("n'affiche pas en double une série déjà reçue par le serveur", () => {
        const tempId = newTempId();
        enqueue({ type: "add-set", exerciseId: 7, kind: "sets", tempId, payload: { client_id: clientId } });
        const server = twoSets();
        server.data.sets.push({ id: 99, set_number: 3, weight: 55, reps: 8, client_id: clientId } as never);
        expect((applyPending("/exercises/7", server) as Rows).data.sets.map((s) => s.id)).toEqual([1, 2, 99]);
    });
});

describe("historique hors ligne", () => {
    const session = (id: number, workoutId: number, performedAt: string, libraryId = 5) => ({
        id,
        workout_id: workoutId,
        user_id: "user-1",
        duration_seconds: 600,
        total_weight: 100,
        volume: 10,
        difficulty: 2,
        notes: null,
        performed_at: performedAt,
        created_at: performedAt,
        workout: { id: workoutId, name: `Séance ${workoutId}` },
        sets: [
            {
                id: id * 10,
                exercise_id: 7,
                library_exercise_id: libraryId,
                exercise_name: "Développé couché",
                exercise_type: "weight",
                kind: "set",
                set_number: 1,
                superset_name: null,
                weight: 60,
                reps: 10,
                duration_seconds: 0,
            },
        ],
    });
    const page = (items: unknown[], total = items.length) => ({
        status: "success",
        message: "",
        data: { items, total, limit: 20, offset: 0 },
    });
    type Page = { data: { items: { id: number }[]; total: number } };
    type Entries = { data: { items: { id: number; sets: unknown[] }[] } };

    const goOffline = () => {
        vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    };
    const get = <T>(endpoint: string) => apiFetchJson<T>(endpoint, { method: "GET" });
    const ids = (body: Page) => body.data.items.map((s) => s.id);

    const workout = {
        status: "success",
        message: "",
        data: {
            id: 3,
            name: "Push",
            exercises: [
                {
                    id: 7,
                    library_exercise_id: 5,
                    name: "Développé couché",
                    type: "weight",
                    position: 0,
                    drop_set_enabled: false,
                    sets: [
                        { id: 1, set_number: 1, weight: 60, reps: 10 },
                        { id: 2, set_number: 2, weight: 60, reps: 8 },
                    ],
                    drop_sets: [],
                    supersets: [],
                },
            ],
        },
    };

    const pendingSession = (tempId: number) =>
        enqueue({
            type: "create-session",
            tempId,
            workoutId: 3,
            payload: {
                client_id: "11111111-0000-4000-8000-000000000000",
                duration_seconds: 900,
                total_weight: 600,
                volume: 10,
                difficulty: 3,
                set_ids: [1],
                performed_at: "2026-03-10T10:00:00.000Z",
            },
        });

    beforeEach(() => {
        writeCache(
            "/sessions?limit=20&offset=0",
            page([
                session(3, 3, "2026-03-05T10:00:00.000Z"),
                session(2, 4, "2026-02-20T10:00:00.000Z", 6),
                session(1, 3, "2026-02-01T10:00:00.000Z"),
            ]),
        );
        writeCache("/workouts/3", workout);
    });

    afterEach(() => vi.restoreAllMocks());

    it("recalcule filtres, statistiques du mois et détail à partir des séances en cache", async () => {
        goOffline();
        expect(ids(await get<Page>("/sessions?workout_id=3&limit=20&offset=0"))).toEqual([3, 1]);
        expect(ids(await get<Page>("/sessions?from=2026-02-15T00:00:00.000Z&limit=100"))).toEqual([3, 2]);
        expect(ids(await get<Page>("/sessions?workout_id=4&limit=1"))).toEqual([2]);
        expect((await get<{ data: { id: number } }>("/sessions/2")).data.id).toBe(2);

        const history = await get<Entries>("/library/exercises/5/history?limit=20&offset=0");
        expect(history.data.items.map((e) => e.id)).toEqual([3, 1]);
        const performed = await get<{ data: { library_exercise_id: number }[] }>("/sessions/exercises");
        expect(performed.data.map((e) => e.library_exercise_id)).toEqual([5, 6]);
    });

    it("affiche partout une séance validée hors ligne, avant son envoi", async () => {
        goOffline();
        const tempId = newTempId();
        pendingSession(tempId);

        const list = await get<Page>("/sessions?limit=20&offset=0");
        expect(ids(list)).toEqual([tempId, 3, 2, 1]);
        expect(list.data.total).toBe(4);
        expect(ids(await get<Page>("/sessions?workout_id=4&limit=20&offset=0"))).toEqual([2]);

        const detail = (await getSession(tempId)).data;
        expect(detail).toMatchObject({ id: tempId, workout: { name: "Push" }, duration_seconds: 900 });
        expect(detail.sets).toHaveLength(1);

        const history = await get<Entries>("/library/exercises/5/history?limit=20&offset=0");
        expect(history.data.items[0].id).toBe(tempId);
        const last = await get<{ data: { id: number } }>("/library/exercises/5/last-performance");
        expect(last.data.id).toBe(tempId);
    });

    it("retire une séance supprimée hors ligne et annule une séance jamais envoyée", async () => {
        goOffline();
        deleteSession(3);
        const list = await get<Page>("/sessions?limit=20&offset=0");
        expect(ids(list)).toEqual([2, 1]);
        expect(list.data.total).toBe(2);

        const tempId = newTempId();
        pendingSession(tempId);
        deleteSession(tempId);
        expect(readOutbox().map((op) => op.type)).toEqual(["delete-session"]);
        expect(ids(await get<Page>("/sessions?limit=20&offset=0"))).toEqual([2, 1]);
    });

    it("retrouve la séance sous son identifiant définitif une fois envoyée", async () => {
        const tempId = newTempId();
        pendingSession(tempId);
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(jsonResponse(201, { status: "success", message: "", data: { id: 42 } }))
            .mockResolvedValueOnce(jsonResponse(200, { status: "success", message: "", data: { id: 42 } }));
        vi.stubGlobal("fetch", fetchMock);

        expect(await flushOutbox()).toBe(true);
        expect(readOutbox()).toHaveLength(0);
        expect((await getSession(tempId)).data.id).toBe(42);
        expect(fetchMock.mock.calls[1][0]).toBe("/sessions/42");
    });
});
