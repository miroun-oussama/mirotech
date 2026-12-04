/**
 * Vrai quand la page a été prérendue (scripts/prerender.mjs) : le premier rendu client doit alors être
 * identique au HTML du serveur, donc sans lecture de localStorage ni de fonctionnalités du navigateur.
 * Évalué une seule fois, avant que React ne touche à #root.
 */
export const prerendered = typeof document !== "undefined" && Boolean(document.getElementById("root")?.hasChildNodes());
