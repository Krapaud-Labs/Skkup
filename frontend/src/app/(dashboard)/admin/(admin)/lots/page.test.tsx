import { beforeEach, expect, test, vi } from "vitest";

const redirectMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ redirect: redirectMock }));

import Page from "./page";

beforeEach(() => redirectMock.mockClear());

test("transfère l’identifiant du lot vers la boutique canonique", async () => {
  await Page({ searchParams: Promise.resolve({ lot: "lot 42/7" }) });
  expect(redirectMock).toHaveBeenCalledWith("/admin/shop?lot=lot%2042%2F7");
});

test("redirige vers la boutique sans paramètre quand aucun lot n’est demandé", async () => {
  await Page({ searchParams: Promise.resolve({}) });
  expect(redirectMock).toHaveBeenCalledWith("/admin/shop");
});
