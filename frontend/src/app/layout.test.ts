import { describe, expect, it } from "vitest";
import { metadata } from "./layout";

describe("métadonnées de marque", () => {
  it("utilise le favicon léger et garde l’icône Apple déclarée séparément", () => {
    expect(metadata.icons).toMatchObject({
      icon: [{ url: "/assets/brand/marks/favicon.ico", sizes: "64x64", type: "image/x-icon" }],
      apple: [{ url: "/assets/brand/marks/apple-icon.png", sizes: "1254x1254", type: "image/png" }],
    });
  });
});
