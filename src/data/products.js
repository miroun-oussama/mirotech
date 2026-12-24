// Catalogue MIROTECH — prix, variantes et mentions de compatibilité communiqués par la boutique.
// Ne pas ajouter de produit, de stock ou d'avis sans validation de MIROTECH.

const COMPAT_AI_BOX =
  "Compatibilité annoncée pour les véhicules à partir de 2018. La présence d'un système CarPlay filaire d'origine et la compatibilité exacte du modèle doivent être vérifiées avant achat.";

export const CATEGORIES = [
  { id: "auto", image: "/assets/categories/auto.webp", value: "Car Accessories", label: "Auto", name: "Technologie automobile", caption: "AI BOX • CARPLAY", className: "category-car" },
  { id: "recharge", image: "/assets/categories/recharge.webp", value: "Charging & Power", label: "Recharge", name: "Recharge & énergie", caption: "SANS FIL • MULTI-APPAREILS", className: "category-power" },
  { id: "telephone", image: "/assets/categories/telephone.webp", value: "Phone Accessories", label: "Téléphone", name: "Accessoires connectés", caption: "PRATIQUE • COMPACT", className: "category-phone" },
  { id: "gadgets", image: "/assets/categories/gadgets.webp", value: "Gadgets", label: "Gadgets", name: "Objets intelligents", caption: "SÉLECTION MIROTECH", className: "category-gadgets" },
];

export const products = [
  {
    id: "smartwatch-hk10-mini",
    name: "Smartwatch HK10 mini — Écran AMOLED",
    categories: ["Gadgets"],
    label: "SMARTWATCH",
    // Résumé court : cartes produit et référencement. Le texte complet est dans « details ».
    description:
      "Montre connectée HK10 mini avec écran AMOLED. Application Wearfit, suivi de la fréquence cardiaque et NFC.",
    details: [
      {
        lang: "ar",
        title: "⌚ Montre Connectée HK10 Mini – Style & Élégance",
        text: "بغيتي smartwatch صغيرة، élégante وعملية؟ 😍 اكتشف HK10 Mini (38mm-41mm)، الساعة الذكية اللي كتجمع بين design moderne، confort و fonctionnalités pratiques باش تكون معاك كل نهار.",
        pointsTitle: "✨ Les fonctionnalités",
        points: [
          [null, "حجم صغير وأنيق كيناسب معصمك وكيعطيك look élégant.", "Format compact 38mm-41mm :"],
          [null, "خليك متابع notifications ديال téléphone ديالك مباشرة من الساعة.", "Notifications intelligentes :"],
          [null, "إمكانية إجراء واستقبال les appels مباشرة من الساعة، حسب إصدار الموديل.", "Appels Bluetooth :"],
          [null, "تابع عدد الخطوات ديالك خلال النهار.", "Suivi des pas :"],
          [null, "راقب النشاط اليومي ديالك.", "Suivi de l’activité sportive :"],
          [null, "مناسبة للاستعمال اليومي وكتكمل style ديالك.", "Design moderne :"],
        ],
        noteTitle: "❤️ علاش تختار HK10 Mini؟",
        note: "بفضل حجمها compact وdesign élégant، HK10 Mini اختيار عملي للي بغا smartwatch خفيفة وأنيقة للاستعمال اليومي.",
      },
    ],
    image: "/assets/smartwatch-hk10-mini-03.webp",
    gallery: [
      "/assets/smartwatch-hk10-mini-03.webp",
      "/assets/smartwatch-hk10-mini-01.webp",
      "/assets/smartwatch-hk10-mini-02.webp",
      "/assets/smartwatch-hk10-mini-04.webp",
      "/assets/smartwatch-hk10-mini-05.webp",
    ],
    variants: [{ label: "HK10 mini", price: 280 }],
    freeDelivery: true,
    compat: "Compatibilité avec votre téléphone à confirmer avant achat.",
  },
  {
    id: "smartwatch-hk10-pro-max-plus",
    name: "Smartwatch HK10 PRO MAX+ — Écran AMOLED",
    categories: ["Gadgets"],
    label: "SMARTWATCH",
    // Résumé court : cartes produit et référencement. Le texte complet est dans « details ».
    description:
      "Montre connectée HK10 PRO MAX+ avec écran AMOLED 2,02 pouces, appels Bluetooth et notifications. Application Wearfit.",
    details: [
      {
        lang: "ar",
        title: "⌚ Montre Connectée HK10 Pro Max+ – Élégance & Technologie",
        text: "خليك toujours connecté مع HK10 Pro Max+\u200E! 😍 استمتع بتجربة مميزة مع écran AMOLED كبير 2.02 pouces، تصميم élégant و fonctionnalités pratiques اللي غادي تسهّل عليك حياتك اليومية.",
        pointsTitle: "✨ Fonctionnalités principales",
        points: [
          [null, "شاشة كبيرة وواضحة بتجربة مشاهدة ممتعة.", "Écran AMOLED 2.02 pouces :"],
          [null, "دير واستقبل les appels مباشرة من ساعتك.", "Appels Bluetooth :"],
          [null, "توصلك notifications ديال WhatsApp, Instagram, Facebook وباقي applications ديال téléphone.", "Notifications intelligentes :"],
          [null, "تابع عدد الخطوات ديالك يومياً.", "Suivi des pas :"],
          [null, "راقب l’activité physique ديالك.", "Suivi sportif :"],
          [null, "élégance et confort باش تناسب جميع styles ديالك.", "Design moderne :"],
        ],
        noteTitle: "❤️ علاش تختار HK10 Pro Max+\u200E؟",
        note: "سواء كنت فالخدمة، فالخروج أو كتدير الرياضة، خلي أهم notifications ديالك ديما معاك وبقا connecté بكل سهولة.",
      },
    ],
    image: "/assets/smartwatch-hk10-pro-max-plus-01.webp",
    gallery: [
      "/assets/smartwatch-hk10-pro-max-plus-01.webp",
      "/assets/smartwatch-hk10-pro-max-plus-02.webp",
      "/assets/smartwatch-hk10-pro-max-plus-03.webp",
      "/assets/smartwatch-hk10-pro-max-plus-04.webp",
    ],
    variants: [{ label: "HK10 PRO MAX+", price: 320 }],
    freeDelivery: true,
    compat: "Compatibilité avec votre téléphone à confirmer avant achat.",
  },
  {
    id: "ai-premium",
    name: "AI Box Android — Série Premium",
    categories: ["Car Accessories"],
    label: "AI BOX ANDROID",
    description:
      "Boîtier multimédia Android pour voiture, configuration 4 Go RAM / 64 Go.",
    image: "/assets/ai-box-premium-02.webp",
    gallery: ["/assets/ai-box-premium-01.webp", "/assets/ai-box-premium-02.webp"],
    variants: [
      { label: "2 Go RAM / 16 Go", price: 590, soldOut: true },
      { label: "2 Go RAM / 32 Go", price: 750, soldOut: true },
      { label: "4 Go RAM / 64 Go", price: 990, soldOut: true },
    ],
    compat: COMPAT_AI_BOX,
  },
  {
    id: "ai-standard",
    name: "AI Box Android — Série Standard",
    categories: ["Car Accessories"],
    label: "AI BOX ANDROID",
    description:
      "Boîtier Android pour enrichir le système multimédia compatible de votre véhicule.",
    details: [
      {
        lang: "ar",
        title: "🚗 Android Smart Box AI – حوّل شاشة سيارتك لـ Smart TV!",
        text: "بغيتي تستمتع بتطبيقاتك المفضلة مباشرة فشاشة الطوموبيل ديالك؟ مع Android Smart Box AI من MIROTECH، تقدر تطوّر تجربة القيادة ديالك وتستمتع بعالم من الترفيه والتكنولوجيا داخل سيارتك!",
        pointsTitle: "🚀 Les fonctionnalités principales",
        points: [
          [null, "واجهة سهلة وعملية للاستعمال اليومي.", "Système Android :"],
          [null, "استمتع بـ YouTube، Netflix، Spotify، Google Maps وتطبيقات أخرى متوافقة.", "Applications multimédias :"],
          [null, "حمّل التطبيقات اللي كتحتاج حسب احتياجاتك.", "Google Play Store :"],
          [null, "اتصال لاسلكي حسب الإمكانيات المتوفرة فالموديل.", "Connectivité :"],
          [null, "تركيب ساهل وسريع، بلا تعقيدات.", "Installation Plug & Play :"],
        ],
        noteTitle: "🚘 Compatibilité",
        note: "⚠️ مهم تعرف أن Android Smart Box AI كتخدم غير مع السيارات اللي مجهزة أصلاً بـ CarPlay filaire أو Android Auto filaire d'origine.",
        noteFollowUp: "تأكد من compatibilité ديال سيارتك قبل ما تدير الطلب.",
        deliveryTitle: "🚚 Livraison & Paiement",
        delivery: [
          "Livraison gratuite partout au Maroc.",
          "Paiement à la livraison.",
          "Commande مباشرة من موقع MIROTECH.",
        ],
        closing: "MIROTECH – التكنولوجيا والراحة فكل رحلة! 🚀",
      },
    ],
    image: "/assets/ai-box-standard-05.webp",
    gallery: [
      "/assets/ai-box-standard-05.webp",
      "/assets/ai-box-standard-06.webp",
      "/assets/ai-box-standard-07.webp",
      "/assets/ai-box-standard-08.webp",
      "/assets/ai-box-standard-04.webp",
      "/assets/ai-box-standard-01.webp",
      "/assets/ai-box-standard-02.webp",
      "/assets/ai-box-standard-03.webp",
    ],
    variants: [
      { label: "2 Go RAM / 16 Go", price: 499 },
      { label: "2 Go RAM / 32 Go", price: 650 },
    ],
    freeDelivery: true,
    compat: "Compatible uniquement avec les véhicules équipés d’origine de CarPlay filaire ou d’Android Auto filaire.",
  },
  {
    id: "charger-5in1",
    name: "Station de charge sans fil 5-en-1",
    categories: ["Charging & Power", "Phone Accessories", "Gadgets"],
    label: "CHARGE & POWER",
    description:
      "Une station multi-appareils avec affichage horaire et zones de recharge sans fil. Vérifiez les appareils compatibles et les conditions de charge.",
    image: "/assets/chargeur-5-en-1-02.webp",
    gallery: [
      "/assets/chargeur-5-en-1-01.webp",
      "/assets/chargeur-5-en-1-02.webp",
      "/assets/chargeur-5-en-1-03.webp",
    ],
    variants: [{ label: "Station 5-en-1", price: 385 }],
    compat:
      "Compatibilité de charge à confirmer selon le modèle de téléphone, de montre et les accessoires utilisés.",
  },
  {
    id: "carplay-2in1",
    name: "Adaptateur sans fil CarPlay & Android Auto 2-en-1",
    categories: ["Car Accessories"],
    label: "CARPLAY • ANDROID AUTO",
    // Résumé court : cartes produit et référencement. Le texte complet est dans « details ».
    description: "Transformez votre CarPlay ou Android Auto filaire en connexion sans fil.",
    details: [
      {
        lang: "fr",
        title: "Adaptateur CarPlay & Android Auto sans fil",
        text: "Transformez votre CarPlay ou Android Auto filaire en connexion sans fil. Branchez simplement l'adaptateur sur le port USB de votre voiture et profitez de vos applications préférées sans câble : GPS, musique, appels et bien plus encore.",
        points: [
          ["📱", "Connexion sans fil"],
          ["🔄", "Connexion automatique"],
          ["🔌", "Installation Plug & Play"],
          ["🚗", "Plus de confort au quotidien"],
        ],
        note: "Compatible uniquement avec les véhicules équipés d'origine de CarPlay ou Android Auto filaire.",
      },
      {
        lang: "ar",
        title: "🇲🇦 محول CarPlay و Android Auto لاسلكي",
        text: "حوّل CarPlay أو Android Auto ديال سيارتك من الاتصال بالكابل إلى الاتصال اللاسلكي. غير ربط المحول بمنفذ USB ديال السيارة واستمتع بالتطبيقات المفضلة عندك بلا كابل: GPS، الموسيقى، المكالمات والمزيد.",
        points: [
          ["📱", "اتصال لاسلكي"],
          ["🔄", "اتصال تلقائي"],
          ["🔌", "تركيب سهل Plug & Play"],
          ["🚗", "راحة أكثر فالسياقة"],
        ],
        note: "متوافق فقط مع السيارات اللي فيها CarPlay أو Android Auto بالكابل من الأصل.",
      },
    ],
    image: "/assets/adaptateur-carplay-01.webp",
    fit: "contain", // visuel type affiche : ne pas rogner le titre
    gallery: [
      "/assets/adaptateur-carplay-01.webp",
      "/assets/adaptateur-carplay-03.webp",
      "/assets/adaptateur-carplay-04.webp",
      "/assets/adaptateur-carplay-05.webp",
      "/assets/adaptateur-carplay-02.webp",
      "/assets/adaptateur-carplay-06.webp",
    ],
    variants: [{ label: "Adaptateur 2-en-1", price: 219 }],
    freeDelivery: true,
    compat:
      "Nécessite un véhicule disposant déjà de CarPlay filaire ou Android Auto filaire d'origine. Ne remplace pas un système absent.",
  },
];

export const getProduct = (id) => products.find((p) => p.id === id);

export const availableVariants = (product) => product.variants.filter((v) => !v.soldOut);

export const isSoldOut = (product) => availableVariants(product).length === 0;

export const minPrice = (product) => Math.min(...availableVariants(product).map((v) => v.price));

export const categoryLabelFor = (product) =>
  product.categories.includes("Car Accessories")
    ? "Technologie automobile"
    : product.categories.includes("Charging & Power")
      ? "Recharge & accessoires"
      : "Objets connectés";
