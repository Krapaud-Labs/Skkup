import { redirect } from "next/navigation";

export default function PageMotDePasseOublie() {
  redirect("/connexion?modal=mot-de-passe-oublie");
}
