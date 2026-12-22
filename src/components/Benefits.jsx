import { Banknote, Headphones, ShoppingBag } from "lucide-react";

// Seuls des points déjà annoncés par MIROTECH : paiement à la livraison, commande, conseils.
const BENEFITS = [
  { icon: Banknote, title: "Paiement à la livraison", desc: "Réglez à la réception" },
  { icon: ShoppingBag, title: "Commande en ligne", desc: "Confirmée par MIROTECH" },
  { icon: Headphones, title: "Conseils & compatibilité", desc: "WhatsApp et Instagram" },
];

export default function Benefits({ className = "" }) {
  return (
    <ul className={`grid grid-cols-1 gap-5 border-t border-white/10 pt-7 sm:grid-cols-3 ${className}`}>
      {BENEFITS.map(({ icon: Icon, title, desc }) => (
        <li key={title} className="flex items-start gap-3">
          <Icon size={25} strokeWidth={1.7} className="shrink-0 text-[#c4f000]" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold max-sm:m-0">{title}</p>
            <p className="mt-1 text-xs text-[#9ba6a6] max-sm:mb-0">{desc}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
