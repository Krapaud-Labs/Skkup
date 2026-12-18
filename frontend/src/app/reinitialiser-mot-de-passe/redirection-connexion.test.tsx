import { afterEach, describe, expect, test, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { RedirectionConnexion } from "./redirection-connexion";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

describe("redirection du lien de réinitialisation", () => {
  afterEach(() => vi.clearAllMocks());

  test("redirige vers la connexion après capture du jeton par le bootstrap", async () => {
    render(<RedirectionConnexion />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/connexion"));
  });
});
