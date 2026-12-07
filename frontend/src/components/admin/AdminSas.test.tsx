/* eslint-disable @next/next/no-img-element */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

const { remplacer, recupererProfil, router } = vi.hoisted(() => {
  const remplacer = vi.fn();
  return {
    remplacer,
    recupererProfil: vi.fn(),
    router: { replace: remplacer },
  };
});

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/dashboard", () => ({ recupererProfil }));
vi.mock("next/image", () => ({ default: (props: React.ImgHTMLAttributes<HTMLImageElement> & { unoptimized?: boolean }) => { const { unoptimized, ...imageProps } = props; void unoptimized; return <img alt={imageProps.alt ?? ""} {...imageProps} />; } }));

import { AdminSas } from "./AdminSas";
import { DashboardToastHost } from "@/components/dashboard/DashboardToastHost";

beforeEach(() => {
  vi.clearAllMocks();
  recupererProfil.mockResolvedValue({ pseudo: "Viewer", role: "VIEWER" });
});

test("redirige un viewer et ne rend pas le contenu admin", async () => {
  const contenu = <div>Contenu administrateur</div>;
  const { queryByText } = render(<AdminSas>{contenu}</AdminSas>);

  await waitFor(() => expect(remplacer).toHaveBeenCalledWith("/dashboard"));
  expect(queryByText("Contenu administrateur")).toBeNull();
});

test("affiche le logo de marque dans le titre du chargement Admin", () => {
  recupererProfil.mockReturnValue(new Promise(() => {}));
  render(<AdminSas><div>Contenu administrateur</div></AdminSas>);

  const title = screen.getByRole("heading", { name: "Administration Skkup" });
  expect(title.querySelector("img[src='/assets/brand/marks/skkup-s-favicon.png']")?.getAttribute("aria-hidden")).toBe("true");
});

test("affiche l’erreur de profil uniquement en popup et garde la reprise", async () => {
  recupererProfil.mockRejectedValueOnce(new Error("503")).mockRejectedValueOnce(new Error("503")).mockRejectedValueOnce(new Error("503")).mockResolvedValueOnce({ pseudo: "Admin", role: "ADMIN" });
  render(<><DashboardToastHost langue="fr" /><AdminSas><div>Console admin</div></AdminSas></>);

  expect((await screen.findByRole("alert")).textContent).toContain("Impossible de charger l’espace administrateur.");
  expect(screen.queryByText("Impossible de charger l’espace administrateur.", { selector: "p" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText("Console admin")).toBeTruthy();
});
