import { useEffect, useState } from "react";
import NumberFlow from "@number-flow/react";
import { money } from "../lib/format";

/**
 * Prix dont les chiffres défilent quand il change ; texte simple si le navigateur ne sait pas animer.
 * Le premier rendu est toujours du texte (identique au HTML prérendu) ; l'animation s'active juste après.
 */
export default function AnimatedPrice({ value }) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    setAnimated(typeof Element !== "undefined" && typeof Element.prototype.animate === "function");
  }, []);
  if (!animated) return money(value);
  return <NumberFlow value={value} locales="fr-FR" suffix=" DH" />;
}
