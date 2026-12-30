import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

class CanalSimule {
  static instances: CanalSimule[] = [];
  private listeners = new Set<(event: MessageEvent<unknown>) => void>();

  constructor() {
    CanalSimule.instances.push(this);
  }

  addEventListener(_type: "message", listener: (event: MessageEvent<unknown>) => void) {
    this.listeners.add(listener);
  }

  postMessage(data: unknown) {
    for (const autre of CanalSimule.instances) {
      if (autre !== this) {
        queueMicrotask(() => autre.listeners.forEach((listener) => listener({ data } as MessageEvent<unknown>)));
      }
    }
  }

  static reset() { CanalSimule.instances = []; }
}

function reponseJson(corps: unknown, statut = 200): Response {
  return new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  if (typeof window === "undefined" || window.localStorage) return;
  const valeurs = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (cle: string) => valeurs.get(cle) ?? null,
      setItem: (cle: string, valeur: string) => valeurs.set(cle, String(valeur)),
      removeItem: (cle: string) => valeurs.delete(cle),
      clear: () => valeurs.clear(),
      key: (index: number) => [...valeurs.keys()][index] ?? null,
      get length() { return valeurs.size; },
    } satisfies Storage,
  });
});

afterEach(() => {
  if (typeof window !== "undefined") window.localStorage?.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
  CanalSimule.reset();
});

describe("coordination logout entre onglets", () => {
  test("annule les GET de l'autre onglet et ignore ses nouveaux appels après succès", async () => {
    vi.stubGlobal("BroadcastChannel", CanalSimule);
    vi.resetModules();
    const ongletQuiFerme = await import("./auth");
    vi.resetModules();
    const autreOnglet = await import("./auth");

    let terminerLogout!: (response: Response) => void;
    let signalProfil: AbortSignal | undefined;
    const fetchSimule = vi.fn((url: string, options: RequestInit = {}) => {
      if (url.includes("/auth/logout")) return new Promise<Response>((resolve) => { terminerLogout = resolve; });
      signalProfil = options.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        signalProfil?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    });
    vi.stubGlobal("fetch", fetchSimule);

    const profil = autreOnglet.fetchAuthentifie("/me");
    const logout = ongletQuiFerme.deconnexion();
    await Promise.resolve();
    expect(signalProfil?.aborted).toBe(true);

    const cartes = autreOnglet.fetchAuthentifie("/me/scratch-cards");
    terminerLogout(new Response(null, { status: 204 }));

    await expect(logout).resolves.toBeUndefined();
    await expect(profil).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    await expect(cartes).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    expect(fetchSimule.mock.calls.filter(([url]) => url.includes("/me/scratch-cards"))).toHaveLength(0);
  });

  test("une erreur HTTP logout reste visible et ne rejoue pas le GET de l’autre onglet", async () => {
    vi.stubGlobal("BroadcastChannel", CanalSimule);
    vi.resetModules();
    const ongletQuiFerme = await import("./auth");
    vi.resetModules();
    const autreOnglet = await import("./auth");

    let signalProfil: AbortSignal | undefined;
    let lectures = 0;
    const fetchSimule = vi.fn((url: string, options: RequestInit = {}) => {
      if (url.includes("/auth/logout")) return Promise.resolve(new Response(JSON.stringify({ message: "refusé" }), { status: 500 }));
      lectures += 1;
      if (lectures === 1) {
        signalProfil = options.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          signalProfil?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        });
      }
      return Promise.resolve(new Response(JSON.stringify({ id: "viewer-1", pseudo: "Lyra" }), { headers: { "Content-Type": "application/json" } }));
    });
    vi.stubGlobal("fetch", fetchSimule);

    const profil = autreOnglet.fetchAuthentifie("/me");
    await expect(ongletQuiFerme.deconnexion()).rejects.toMatchObject({ statut: 500 });
    await expect(profil).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    await expect(autreOnglet.fetchAuthentifie("/me/scratch-cards")).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    expect(lectures).toBe(1);
  });

  test("une erreur réseau logout ambiguë reste visible et garde les autres onglets fermés", async () => {
    vi.stubGlobal("BroadcastChannel", CanalSimule);
    vi.resetModules();
    const ongletQuiFerme = await import("./auth");
    vi.resetModules();
    const autreOnglet = await import("./auth");
    let signalProfil: AbortSignal | undefined;
    const fetchSimule = vi.fn((url: string, options: RequestInit = {}) => {
      if (url.includes("/auth/logout")) return Promise.reject(new TypeError("NetworkError"));
      signalProfil = options.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) => {
        signalProfil?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    });
    vi.stubGlobal("fetch", fetchSimule);

    const profil = autreOnglet.fetchAuthentifie("/me");
    const logout = ongletQuiFerme.deconnexion();
    const attenteProfil = expect(profil).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    await expect(logout).rejects.toMatchObject({ message: "Impossible de joindre le serveur. Vérifie ta connexion." });

    expect(signalProfil?.aborted).toBe(true);
    await attenteProfil;
    await expect(autreOnglet.fetchAuthentifie("/me/scratch-cards")).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    expect(fetchSimule.mock.calls.filter(([url]) => url.includes("/me/scratch-cards"))).toHaveLength(0);
  });

  test("un nouvel onglet lit l’état fermé durable, puis reprend après connexion", async () => {
    vi.stubGlobal("BroadcastChannel", CanalSimule);
    vi.resetModules();
    const onglet = await import("./auth");
    const fetchSimule = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(reponseJson({ pseudo: "Lyra" }))
      .mockResolvedValueOnce(reponseJson({ id: "viewer-1", pseudo: "Lyra" }));
    vi.stubGlobal("fetch", fetchSimule);

    await onglet.deconnexion();
    vi.resetModules();
    const nouvelOnglet = await import("./auth");
    await expect(nouvelOnglet.fetchAuthentifie("/me")).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    expect(fetchSimule).toHaveBeenCalledTimes(1);

    await onglet.connexion({ email: "lyra@example.com", motDePasse: "secret" });
    await expect(nouvelOnglet.fetchAuthentifie("/me")).resolves.toMatchObject({ pseudo: "Lyra" });
    expect(fetchSimule).toHaveBeenCalledTimes(3);
  });

  test("une connexion concurrente attend la fin du logout avant de rouvrir la session", async () => {
    vi.stubGlobal("BroadcastChannel", CanalSimule);
    vi.resetModules();
    const ongletQuiFerme = await import("./auth");
    vi.resetModules();
    const autreOnglet = await import("./auth");
    let terminerLogout!: (response: Response) => void;
    const fetchSimule = vi.fn((url: string) => {
      if (url.includes("/auth/logout")) return new Promise<Response>((resolve) => { terminerLogout = resolve; });
      if (url.includes("/auth/login")) return Promise.resolve(reponseJson({ pseudo: "Lyra" }));
      return Promise.resolve(reponseJson({ id: "viewer-1", pseudo: "Lyra" }));
    });
    vi.stubGlobal("fetch", fetchSimule);

    const logout = ongletQuiFerme.deconnexion();
    await Promise.resolve();
    const login = autreOnglet.connexion({ email: "lyra@example.com", motDePasse: "secret" });
    await Promise.resolve();
    expect(fetchSimule.mock.calls.filter(([url]) => url.includes("/auth/login"))).toHaveLength(0);

    terminerLogout(new Response(null, { status: 204 }));
    await expect(logout).resolves.toBeUndefined();
    await expect(login).resolves.toMatchObject({ pseudo: "Lyra" });
    await expect(autreOnglet.fetchAuthentifie("/me")).resolves.toMatchObject({ pseudo: "Lyra" });
  });

  test("sans BroadcastChannel, une connexion lit pending et attend la fin du logout durable", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    window.localStorage.setItem("skkup:session:logout-state", JSON.stringify({ etat: "pending", id: "logout-externe" }));
    vi.resetModules();
    const auth = await import("./auth");
    const fetchSimule = vi.fn().mockResolvedValue(reponseJson({ pseudo: "Lyra" }));
    vi.stubGlobal("fetch", fetchSimule);

    const login = auth.connexion({ email: "lyra@example.com", motDePasse: "secret" });
    await Promise.resolve();
    expect(fetchSimule).not.toHaveBeenCalled();

    window.localStorage.setItem("skkup:session:logout-state", JSON.stringify({ etat: "closed", id: "logout-externe" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "skkup:session:logout-state" }));
    await expect(login).resolves.toMatchObject({ pseudo: "Lyra" });
    expect(fetchSimule).toHaveBeenCalledOnce();
  });

  test("un pending orphelin expire en état fermé, puis permet une nouvelle connexion", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("BroadcastChannel", undefined);
    window.localStorage.setItem("skkup:session:logout-state", JSON.stringify({
      etat: "pending",
      id: "onglet-ferme",
      startedAt: Date.now(),
    }));
    vi.resetModules();
    const auth = await import("./auth");
    const fetchSimule = vi.fn().mockResolvedValue(reponseJson({ pseudo: "Lyra" }));
    vi.stubGlobal("fetch", fetchSimule);

    const requete = auth.fetchAuthentifie("/me");
    const attenteRequete = expect(requete).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    await vi.advanceTimersByTimeAsync(60_000);

    await attenteRequete;
    expect(fetchSimule).not.toHaveBeenCalled();
    expect(JSON.parse(window.localStorage.getItem("skkup:session:logout-state") ?? "null")).toMatchObject({
      etat: "closed",
      id: "onglet-ferme",
    });
    await expect(auth.connexion({ email: "lyra@example.com", motDePasse: "secret" })).resolves.toMatchObject({ pseudo: "Lyra" });
  });

  test("un startedAt futur ne prolonge pas l’expiration au-delà de 60 secondes", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("BroadcastChannel", undefined);
    window.localStorage.setItem("skkup:session:logout-state", JSON.stringify({
      etat: "pending",
      id: "horloge-future",
      startedAt: Date.now() + 24 * 60 * 60 * 1_000,
    }));
    vi.resetModules();
    const auth = await import("./auth");
    const requete = auth.fetchAuthentifie("/me");
    const attenteRequete = expect(requete).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });

    await vi.advanceTimersByTimeAsync(60_000);

    await attenteRequete;
    expect(JSON.parse(window.localStorage.getItem("skkup:session:logout-state") ?? "null")).toMatchObject({
      etat: "closed",
      id: "horloge-future",
    });
  });

  test.each([
    { resultat: "échec" as const, success: false },
    { resultat: "succès" as const, success: true },
  ])("un résultat $resultat tardif reste sûr après expiration et reconnexion, même sans stockage", async ({ success }) => {
    vi.useFakeTimers();
    vi.stubGlobal("BroadcastChannel", CanalSimule);
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => { throw new Error("stockage bloqué"); });
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => { throw new Error("stockage bloqué"); });
    vi.resetModules();
    const ongletQuiFerme = await import("./auth");
    vi.resetModules();
    const autreOnglet = await import("./auth");
    let terminerLogout!: (response: Response) => void;
    const fetchSimule = vi.fn((url: string) => {
      if (url.includes("/auth/logout")) return new Promise<Response>((resolve) => { terminerLogout = resolve; });
      if (url.includes("/scratch-cards")) return Promise.resolve(reponseJson({ message: "session expirée" }, 401));
      return Promise.resolve(reponseJson({ id: "viewer-1", pseudo: "Lyra" }));
    });
    vi.stubGlobal("fetch", fetchSimule);

    const logout = ongletQuiFerme.deconnexion();
    await Promise.resolve();
    const lecture = autreOnglet.fetchAuthentifie("/me");
    const attenteLecture = expect(lecture).rejects.toMatchObject({ name: "RequeteAuthentifieeAnnulee" });
    await vi.advanceTimersByTimeAsync(60_000);
    await attenteLecture;
    await expect(autreOnglet.connexion({ email: "lyra@example.com", motDePasse: "secret" })).resolves.toMatchObject({
      pseudo: "Lyra",
    });

    if (success) {
      terminerLogout(new Response(null, { status: 204 }));
      await expect(logout).resolves.toBeUndefined();
    } else {
      terminerLogout(new Response(JSON.stringify({ message: "refusé" }), { status: 500 }));
      await expect(logout).rejects.toMatchObject({ statut: 500 });
    }
    await expect(autreOnglet.fetchAuthentifie("/me/scratch-cards")).rejects.toMatchObject({
      name: "RequeteAuthentifieeAnnulee",
    });
  });

  test("n’instancie pas BroadcastChannel pendant un import SSR", async () => {
    const construct = vi.fn();
    vi.stubGlobal("BroadcastChannel", construct);
    vi.stubGlobal("window", undefined);
    vi.resetModules();
    await expect(import("./auth")).resolves.toBeDefined();
    expect(construct).not.toHaveBeenCalled();
  });
});
