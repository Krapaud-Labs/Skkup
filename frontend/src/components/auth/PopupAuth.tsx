"use client";

import { BoutonCTA } from "@/components/ui/BoutonCTA";

export function PopupAuth({
  titre,
  message,
  type = "success",
  bouton,
  onFermer,
  boutonSecondaire,
  onActionSecondaire,
}: {
  titre: string;
  message: string;
  type?: "success" | "error";
  bouton: string;
  onFermer: () => void;
  boutonSecondaire?: string;
  onActionSecondaire?: () => void;
}) {
  return (
    <div className="skuup-public-modal-backdrop skuup-auth-popup-backdrop" role="presentation">
      <section
        className={`skuup-auth-popup${type === "error" ? " is-error" : ""}`}
        role={type === "error" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="skuup-auth-popup-title"
        aria-describedby="skuup-auth-popup-message"
      >
        <h2 id="skuup-auth-popup-title">{titre}</h2>
        <p id="skuup-auth-popup-message">{message}</p>
        <div className="skuup-auth-popup-actions">
          {boutonSecondaire && onActionSecondaire && (
            <BoutonCTA type="button" variante="secondaire" onClick={onActionSecondaire}>
              {boutonSecondaire}
            </BoutonCTA>
          )}
          <BoutonCTA type="button" onClick={onFermer}>{bouton}</BoutonCTA>
        </div>
      </section>
    </div>
  );
}
