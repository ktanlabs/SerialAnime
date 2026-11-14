import { fail, ok, type Result } from "./result";

export const MARKET_ITEM_KINDS = [
  "avatar_frame",
  "profile_banner",
  "profile_background",
  "profile_effect",
  "name_effect",
  "name_font",
  "profile_plaque",
  "animated_badge",
  "avatar",
  "profile_gradient",
  "badge_showcase_slot",
] as const;
export type MarketItemKind = (typeof MARKET_ITEM_KINDS)[number];

export const MARKET_ITEM_KIND_LABELS: Record<MarketItemKind, string> = {
  avatar_frame: "Karakter çerçevesi",
  profile_banner: "Profil bannerı",
  profile_background: "Profil arka planı",
  profile_effect: "Profil efekti",
  name_effect: "İsim efekti",
  name_font: "İsim fontu",
  profile_plaque: "Profil plaketi",
  animated_badge: "Animasyonlu rozet",
  avatar: "Karakter fotoğrafı",
  profile_gradient: "Profil gradyanı",
  badge_showcase_slot: "Vitrin yuvası",
};

/** Yalnızca vitrinde satılan türler (arsiv türleri hariç). */
export const MARKET_SHELF_KINDS = [
  "avatar_frame",
  "profile_banner",
  "profile_background",
  "profile_effect",
  "name_effect",
  "name_font",
  "profile_plaque",
  "animated_badge",
  "avatar",
] as const satisfies readonly MarketItemKind[];

export const MARKET_RARITIES = ["common", "rare", "epic", "mythic"] as const;
export type MarketRarity = (typeof MARKET_RARITIES)[number];

export const MARKET_RARITY_LABELS: Record<MarketRarity, string> = {
  common: "Yaygın",
  rare: "Nadir",
  epic: "Destansı",
  mythic: "Mitik",
};

/** Kart sıralamasında yaygından mitiğe. */
export const MARKET_RARITY_ORDER: Record<MarketRarity, number> = {
  common: 0,
  rare: 1,
  epic: 2,
  mythic: 3,
};

export interface MarketItemDefinition {
  id: string;
  kind: MarketItemKind;
  title: string;
  description: string;
  priceCredits: number;
  /** CSS'e uygulanacak değer (gradyan/efekt için); çerçeve gibi görsel öğelerde asset yolu. */
  value: string;
  rarity: MarketRarity;
  /** Koleksiyon adı: kartlarda ve detayda üst etiket olarak görünür. */
  collection: string;
}

/** Eski katalog kayıtları: satışta görünmez, yalnızca sahiplik/kuşanma çözümü için tutulur. */
export type LegacyMarketItem = Omit<MarketItemDefinition, "rarity" | "collection"> & {
  rarity?: MarketRarity;
  collection?: string;
};

/**
 * Market kataloğu (Modül 9/10). Kod içinde sabit — DB'de yalnızca SATIN ALMA kaydı tutulur.
 * Yeni öğe eklemek bir dağıtımdır; canlı düzenleme Faz 7'de admin panelinden gelecek.
 */
const LEGACY_MARKET_ITEMS: readonly LegacyMarketItem[] = [
  {
    id: "frame_sakura",
    kind: "avatar_frame",
    title: "Sakura Çerçeve",
    description: "Profiline zarif bir kiraz çiçeği çerçevesi.",
    priceCredits: 150,
    value: "sakura",
  },
  {
    id: "frame_neon",
    kind: "avatar_frame",
    title: "Neon Çerçeve",
    description: "Parlak, canlı bir neon çerçeve.",
    priceCredits: 200,
    value: "neon",
  },
  {
    id: "gradient_sunset",
    kind: "profile_gradient",
    title: "Gün Batımı",
    description: "Turuncudan mora yumuşak bir geçiş.",
    priceCredits: 120,
    value: "linear-gradient(135deg, oklch(0.75 0.15 40), oklch(0.55 0.18 320))",
  },
  {
    id: "gradient_ocean",
    kind: "profile_gradient",
    title: "Okyanus",
    description: "Derin maviden turkuaza geçiş.",
    priceCredits: 120,
    value: "linear-gradient(135deg, oklch(0.45 0.15 250), oklch(0.7 0.14 200))",
  },
  {
    id: "frame_galaxy",
    kind: "avatar_frame",
    title: "Galaksi Çerçeve",
    description: "Yıldız tozu ve mor bir hâle.",
    priceCredits: 240,
    value: "galaxy",
  },
  {
    id: "frame_gold",
    kind: "avatar_frame",
    title: "Altın Çerçeve",
    description: "Sakin ve pahalı duran klasik.",
    priceCredits: 300,
    value: "gold",
  },
  {
    id: "frame_fire",
    kind: "avatar_frame",
    title: "Alev Çerçeve",
    description: "Animasyonun tam ortasından gelen sıcaklık.",
    priceCredits: 260,
    value: "fire",
  },
  {
    id: "frame_holo",
    kind: "avatar_frame",
    title: "Hologram Çerçeve",
    description: "Fütüristik, sera yeşili parıltı.",
    priceCredits: 280,
    value: "holo",
  },
  {
    id: "frame_aurora",
    kind: "avatar_frame",
    title: "Kutup Işığı",
    description: "Yeşil-mavi akan bir hâle.",
    priceCredits: 320,
    value: "aurora",
  },
  {
    id: "frame_pixel",
    kind: "avatar_frame",
    title: "Piksel Çerçeve",
    description: "Retro oyun estetiği sevenlere.",
    priceCredits: 140,
    value: "pixel",
  },
  {
    id: "gradient_sakura",
    kind: "profile_gradient",
    title: "Sakura Bahçesi",
    description: "Pembe çiçeklerden yumuşak bir kapak.",
    priceCredits: 140,
    value: "linear-gradient(135deg, oklch(0.82 0.12 350), oklch(0.62 0.15 320))",
  },
  {
    id: "gradient_midnight",
    kind: "profile_gradient",
    title: "Gece Yarısı",
    description: "Koyu lacivertten mora sakin bir geçiş.",
    priceCredits: 140,
    value: "linear-gradient(135deg, oklch(0.32 0.09 265), oklch(0.45 0.14 300))",
  },
  {
    id: "gradient_forest",
    kind: "profile_gradient",
    title: "Orman Sisi",
    description: "Yeşilin en huzurlu tonları.",
    priceCredits: 140,
    value: "linear-gradient(135deg, oklch(0.4 0.09 160), oklch(0.62 0.12 140))",
  },
  {
    id: "name_effect_glow",
    kind: "name_effect",
    title: "Işıma",
    description: "Kullanıcı adın hafifçe parlar.",
    priceCredits: 220,
    value: "glow",
  },
  {
    id: "name_effect_shimmer",
    kind: "name_effect",
    title: "Dalgalanma",
    description: "Renk geçişli, dikkat çeken bir isim.",
    priceCredits: 280,
    value: "shimmer",
  },
  {
    id: "name_effect_sparkle",
    kind: "name_effect",
    title: "Parıltı",
    description: "Kullanıcı adının yanında hafif bir parıltı.",
    priceCredits: 250,
    value: "sparkle",
  },
  {
    id: "showcase_slot_extra",
    kind: "badge_showcase_slot",
    title: "Ekstra vitrin yuvası",
    description: "Profilinde bir rozet daha sergile.",
    priceCredits: 300,
    value: "1",
  },

  /* ---- Animasyonlu (GIF hissi veren) çerçeveler ---- */
  {
    id: "frame_aurora_flow",
    kind: "avatar_frame",
    title: "Kutup Işığı Akışı",
    description: "Yeşilden mora akan, canlı bir hâle.",
    priceCredits: 340,
    value: "aurora_flow",
  },
  {
    id: "frame_flame_dance",
    kind: "avatar_frame",
    title: "Alev Dansı",
    description: "Nefes alan turuncu alev halkası.",
    priceCredits: 320,
    value: "flame_dance",
  },
  {
    id: "frame_cyber_glitch",
    kind: "avatar_frame",
    title: "Siber Parazit",
    description: "Pembe-mavi neon arasında titreyen çerçeve.",
    priceCredits: 360,
    value: "cyber_glitch",
  },
  {
    id: "frame_rainbow_orbit",
    kind: "avatar_frame",
    title: "Gökkuşağı Yörüngesi",
    description: "Renkleri dönen, kutlama havasında bir çerçeve.",
    priceCredits: 300,
    value: "rainbow_orbit",
  },
  {
    id: "frame_heartbeat",
    kind: "avatar_frame",
    title: "Kalp Atışı",
    description: "Sakin bir ritimle atan sakura pembesi.",
    priceCredits: 280,
    value: "heartbeat",
  },
  {
    id: "frame_snowfall",
    kind: "avatar_frame",
    title: "Kar Yağışı",
    description: "Soğuk mavi bir parıltıyla nefes alır.",
    priceCredits: 260,
    value: "snowfall",
  },
  {
    id: "frame_thunder",
    kind: "avatar_frame",
    title: "Şimşek",
    description: "Aralıklarla çakan sarı-mor bir enerji.",
    priceCredits: 380,
    value: "thunder",
  },
  {
    id: "frame_pulse",
    kind: "avatar_frame",
    title: "Nabız",
    description: "Vurgu renginle atan minimal bir halka.",
    priceCredits: 240,
    value: "pulse",
  },

  /* ---- Hareketli profil bannerları ---- */
  {
    id: "banner_aurora",
    kind: "profile_banner",
    title: "Aurora Perdesi",
    description: "Yavaşça kayan yeşil-mor ışık perdesi.",
    priceCredits: 260,
    value: "banner_aurora",
  },
  {
    id: "banner_sunset_wave",
    kind: "profile_banner",
    title: "Gün Batımı Dalgası",
    description: "Turuncu-pembe dalgaların sürekli aktığı bir kapak.",
    priceCredits: 220,
    value: "banner_sunset_wave",
  },
  {
    id: "banner_cyber_grid",
    kind: "profile_banner",
    title: "Siber Izgara",
    description: "Neon çizgilerin kaydığı retro-fütüristik zemin.",
    priceCredits: 240,
    value: "banner_cyber_grid",
  },
  {
    id: "banner_sakura_wind",
    kind: "profile_banner",
    title: "Sakura Rüzgârı",
    description: "Pembe yaprakların süzüldüğü yumuşak bir banner.",
    priceCredits: 200,
    value: "banner_sakura_wind",
  },
  {
    id: "banner_starry_night",
    kind: "profile_banner",
    title: "Yıldızlı Gece",
    description: "Derin lacivertte parıldayan yıldız tozu.",
    priceCredits: 280,
    value: "banner_starry_night",
  },
  {
    id: "banner_ember",
    kind: "profile_banner",
    title: "Kor Ateşi",
    description: "Koyu zeminde yavaşça parlayan korlar.",
    priceCredits: 220,
    value: "banner_ember",
  },

  /* ---- Market avatarları ---- */
  {
    id: "avatar_gojou",
    kind: "avatar",
    title: "Satoru Gojou",
    description: "En çok favorilenen karakterlerden biri.",
    priceCredits: 180,
    value: "/avatars/127691.webp",
  },
  {
    id: "avatar_frieren",
    kind: "avatar",
    title: "Frieren",
    description: "Sakin ve zarif bir elf büyücü.",
    priceCredits: 180,
    value: "/avatars/176754.webp",
  },
  {
    id: "avatar_maomao",
    kind: "avatar",
    title: "Maomao",
    description: "Sarayın en keskin gözü.",
    priceCredits: 160,
    value: "/avatars/126824.webp",
  },
  {
    id: "avatar_gojo_dark",
    kind: "avatar",
    title: "Levi Ackerman",
    description: "İnsanlığın en güçlü askeri.",
    priceCredits: 180,
    value: "/avatars/45627.webp",
  },
  {
    id: "avatar_violet",
    kind: "avatar",
    title: "Violet Evergarden",
    description: "Mektupları kelimelere döken otomaton.",
    priceCredits: 170,
    value: "/avatars/90169.png",
  },
  {
    id: "avatar_anya",
    kind: "avatar",
    title: "Anya Forger",
    description: "Dünyanın en tatlı telepatı.",
    priceCredits: 170,
    value: "/avatars/138100.png",
  },
  {
    id: "avatar_power",
    kind: "avatar",
    title: "Power",
    description: "Kan şeytanı, gürültünün vücut bulmuş hâli.",
    priceCredits: 170,
    value: "/avatars/137079.png",
  },
  {
    id: "avatar_makima",
    kind: "avatar",
    title: "Makima",
    description: "Kontrol şeytanı; sakin ama tehlikeli.",
    priceCredits: 200,
    value: "/avatars/137080.webp",
  },
];

/**
 * Güncel market kataloğu. Eski katalog yalnızca sahiplik/kuşanma kayıtları çözülebilsin diye
 * `LEGACY_MARKET_ITEMS` altında tutulur; satışta görünmez.
 */
const PREMIUM_LEGACY_ITEMS: readonly LegacyMarketItem[] = [
  /* ---- Premium animasyonlu çerçeveler (arşiv) ---- */
  {
    id: "frame_celestial",
    kind: "avatar_frame",
    title: "Göksel Taç",
    description: "Altın yörüngelerde dönen, yıldız tozuyla çevrili prestij çerçevesi.",
    priceCredits: 640,
    value: "celestial",
  },
  {
    id: "frame_void_bloom",
    kind: "avatar_frame",
    title: "Boşluk Çiçeği",
    description: "Karanlığın içinden açan mor bir enerji halkası.",
    priceCredits: 580,
    value: "void_bloom",
  },
  {
    id: "frame_prism_cycle",
    kind: "avatar_frame",
    title: "Prizma Döngüsü",
    description: "Tüm renk tayfını yumuşakça döndüren, cam gibi parlak bir çerçeve.",
    priceCredits: 520,
    value: "prism_cycle",
  },
  {
    id: "frame_sakura_storm",
    kind: "avatar_frame",
    title: "Sakura Fırtınası",
    description: "Pembe taç yaprakların savrulduğu romantik bir hâle.",
    priceCredits: 460,
    value: "sakura_storm",
  },
  {
    id: "frame_abyss_current",
    kind: "avatar_frame",
    title: "Derin Akıntı",
    description: "Lacivert ve turkuazın nefes alan dalgaları.",
    priceCredits: 480,
    value: "abyss_current",
  },
  {
    id: "frame_solar_flare",
    kind: "avatar_frame",
    title: "Güneş Patlaması",
    description: "Kor hâlinde yanıp sönen turuncu bir güç halkası.",
    priceCredits: 500,
    value: "solar_flare",
},
  {
    id: "frame_frost_crown",
    kind: "avatar_frame",
    title: "Buz Tacı",
    description: "Kırılan buz kristallerinin soğuk mavi parıltısı.",
    priceCredits: 440,
    value: "frost_crown",
  },
  {
    id: "frame_neon_heart",
    kind: "avatar_frame",
    title: "Neon Kalp",
    description: "Pembe-mavi neonun nabız gibi attığı cesur bir çerçeve.",
    priceCredits: 430,
    value: "neon_heart",
  },

  /* ---- Sahne gibi akan profil kapakları ---- */
  {
    id: "banner_moonlit_torii",
    kind: "profile_banner",
    title: "Mehtaplı Torii",
    description: "Ay ışığında süzülen sis ve kızıl torii kapısı hissi.",
    priceCredits: 420,
    value: "moonlit_torii",
  },
  {
    id: "banner_neon_district",
    kind: "profile_banner",
    title: "Neon Mahalle",
    description: "Yağmurlu gecede akan neon tabelalar ve yansımalar.",
    priceCredits: 400,
    value: "neon_district",
  },
  {
    id: "banner_petal_sea",
    kind: "profile_banner",
    title: "Yaprak Denizi",
    description: "Ufka doğru savrulan pembe taç yapraklarından bir dalga.",
    priceCredits: 380,
    value: "petal_sea",
  },
  {
    id: "banner_aurora_peak",
    kind: "profile_banner",
    title: "Kutup Zirvesi",
    description: "Karlı dağların üzerinde yeşil-mor aurora perdesi.",
    priceCredits: 450,
    value: "aurora_peak",
  },

  /* ---- Işıltılı isim efektleri ---- */
  {
    id: "name_aurora_shine",
    kind: "name_effect",
    title: "Aurora Işıltısı",
    description: "İsminin üzerinden yeşil-mor bir ışık dalgası geçer.",
    priceCredits: 360,
    value: "aurora_shine",
  },
  {
    id: "name_gold_leaf",
    kind: "name_effect",
    title: "Altın Varak",
    description: "Yaldızlı, sıcak bir parıltıyla akan isim.",
    priceCredits: 340,
    value: "gold_leaf",
  },
  {
    id: "name_neon_pulse",
    kind: "name_effect",
    title: "Neon Nabız",
    description: "Pembe neonun ritmik olarak parladığı bir isim.",
    priceCredits: 320,
    value: "neon_pulse",
  },
  {
    id: "name_ink_bleed",
    kind: "name_effect",
    title: "Mürekkep İzi",
    description: "Kâğıda yayılan mürekkep gibi yumuşak, edebi bir efekt.",
    priceCredits: 300,
    value: "ink_bleed",
  },

  /* ---- Profil gradyanları ---- */
  {
    id: "gradient_tsuki",
    kind: "profile_gradient",
    title: "Tsuki",
    description: "Gece mavisi ile gümüş ay ışığının buluşması.",
    priceCredits: 220,
    value: "linear-gradient(135deg, oklch(0.24 0.07 265), oklch(0.62 0.05 250), oklch(0.36 0.1 300))",
  },
  {
    id: "gradient_kitsune",
    kind: "profile_gradient",
    title: "Kitsune",
    description: "Kızıl turuncu ve altın tonlarında sıcak bir kapak.",
    priceCredits: 220,
    value: "linear-gradient(135deg, oklch(0.58 0.17 40), oklch(0.76 0.14 75), oklch(0.48 0.15 25))",
  },
  {
    id: "gradient_matcha",
    kind: "profile_gradient",
    title: "Matcha",
    description: "Yumuşak yeşil ve krem tonlarında sakin bir kapak.",
    priceCredits: 200,
    value: "linear-gradient(135deg, oklch(0.66 0.11 135), oklch(0.88 0.05 100), oklch(0.54 0.1 155))",
  },
];

/**
 * Yeni Sakura Market kataloğu.
 *
 * Her öğe gerçekten profilde çalışan bir görsel karşılığa sahiptir (bkz. lib/profile/styles.ts).
 * Fiyatlar nadirliğe göre katmanlıdır; böylece yeni kullanıcı birkaç görevle ilk süsüne,
 * düzenli oyuncu ise mitik parçalara ulaşabilir.
 */
export const MARKET_ITEMS: readonly MarketItemDefinition[] = [
  /* ---- Karakter çerçeveleri ---- */
  {
    id: "frame_matcha_glow",
    kind: "avatar_frame",
    title: "Matcha Işıması",
    description: "Çay seremonisinden süzülen yumuşak yeşil bir hâle; sakin bir başlangıç.",
    priceCredits: 140,
    value: "matcha_glow",
    rarity: "common",
    collection: "Sakin Bahçe",
  },
  {
    id: "frame_kintsugi",
    kind: "avatar_frame",
    title: "Kintsugi Halkası",
    description: "Kırılan yerin altınla onarıldığı bir çerçeve: hasar da bir hikâyedir.",
    priceCredits: 380,
    value: "kintsugi",
    rarity: "rare",
    collection: "Mürekkep Ustaları",
  },
  {
    id: "frame_ink_brush",
    kind: "avatar_frame",
    title: "Mürekkep Fırçası",
    description: "Tek bir sumi-e vuruşunun avatarını çevrelediği, kâğıt dokulu halka.",
    priceCredits: 300,
    value: "ink_brush",
    rarity: "rare",
    collection: "Mürekkep Ustaları",
  },
  {
    id: "frame_oni",
    kind: "avatar_frame",
    title: "Oni Maskesi",
    description: "Kızıl boynuzlar ve dişler: gecenin bekçisi artık senin yanında.",
    priceCredits: 340,
    value: "oni",
    rarity: "rare",
    collection: "Yokai Gecesi",
  },
  {
    id: "frame_butterfly",
    kind: "avatar_frame",
    title: "Kelebek Kanadı",
    description: "Mor ve turkuaz kanatların avatarının ardında yavaşça açılıp kapandığı çerçeve.",
    priceCredits: 560,
    value: "butterfly",
    rarity: "epic",
    collection: "Yokai Gecesi",
  },
  {
    id: "frame_sakura_crown",
    kind: "avatar_frame",
    title: "Sakura Tacı",
    description: "Çiçek açmış dallardan örülü taç; profiline baharın ilk sabahını taşır.",
    priceCredits: 680,
    value: "sakura_crown",
    rarity: "epic",
    collection: "Sakura Mevsimi",
  },
  {
    id: "frame_shinigami",
    kind: "avatar_frame",
    title: "Şinigami Peçesi",
    description: "Sisin içinden süzülen soluk bir hâle; ölüm sessiz, ama zarif gelir.",
    priceCredits: 740,
    value: "shinigami",
    rarity: "epic",
    collection: "Yokai Gecesi",
  },
  {
    id: "frame_kitsune_fire",
    kind: "avatar_frame",
    title: "Kitsune Ateşi",
    description: "Dokuz kuyruklu tilkinin ruh ateşi: turuncu ve altın alevlerde dönen bir taç.",
    priceCredits: 1050,
    value: "kitsune_fire",
    rarity: "mythic",
    collection: "Efsane Ruhlar",
  },
  {
    id: "frame_titan_verdict",
    kind: "avatar_frame",
    title: "Titan Hükmü",
    description: "Duvarların ötesinden gelen bronz bir mühür; taşıyanın adı kayda geçer.",
    priceCredits: 1200,
    value: "titan_verdict",
    rarity: "mythic",
    collection: "Efsane Ruhlar",
  },

  /* ---- Profil arka planları ---- */
  {
    id: "bg_petal_drift",
    kind: "profile_background",
    title: "Taç Yaprağı Rüzgârı",
    description: "Uçuşan pembe yaprakların arasından geçen yumuşak bir bahar esintisi.",
    priceCredits: 160,
    value: "pbg_petal_drift",
    rarity: "common",
    collection: "Sakura Mevsimi",
  },
  {
    id: "bg_winter_lake",
    kind: "profile_background",
    title: "Kış Gölü",
    description: "Donmuş bir gölün üzerinde asılı kalan sis ve soluk mavi bir ufuk.",
    priceCredits: 190,
    value: "pbg_winter_lake",
    rarity: "common",
    collection: "Kış Sessizliği",
  },
  {
    id: "bg_dusk_shrine",
    kind: "profile_background",
    title: "Alacakaranlık Tapınağı",
    description: "Turuncu gökyüzü altında, kızıl kapıların gölgesinde bir tapınak avlusu.",
    priceCredits: 320,
    value: "pbg_dusk_shrine",
    rarity: "rare",
    collection: "Mürekkep Ustaları",
  },
  {
    id: "bg_ink_forest",
    kind: "profile_background",
    title: "Mürekkep Ormanı",
    description: "Sumi-e fırçasıyla çizilmiş bambular ve sisin içinde kaybolan bir patika.",
    priceCredits: 360,
    value: "pbg_ink_forest",
    rarity: "rare",
    collection: "Mürekkep Ustaları",
  },
  {
    id: "bg_neon_alley",
    kind: "profile_background",
    title: "Neon Sokak",
    description: "Yağmurla parlayan asfalt, tabelalar ve arkadan geçen bir trenin ışığı.",
    priceCredits: 620,
    value: "pbg_neon_alley",
    rarity: "epic",
    collection: "Neon Gece",
  },
  {
    id: "bg_blood_moon",
    kind: "profile_background",
    title: "Kanlı Ay",
    description: "Ufku kaplayan kızıl bir ay ve siluet hâlinde yükselen kuleler.",
    priceCredits: 980,
    value: "pbg_blood_moon",
    rarity: "mythic",
    collection: "Efsane Ruhlar",
  },

  /* ---- Profil efektleri ---- */
  {
    id: "fx_snow",
    kind: "profile_effect",
    title: "Kar Sessizliği",
    description: "Profilinin üzerinden yavaşça süzülen iri kar taneleri.",
    priceCredits: 180,
    value: "pfx_snow",
    rarity: "common",
    collection: "Kış Sessizliği",
  },
  {
    id: "fx_embers",
    kind: "profile_effect",
    title: "Kor Yağmuru",
    description: "Aşağıdan yukarı süzülen turuncu kıvılcımlar; sıcak ama sakin.",
    priceCredits: 380,
    value: "pfx_embers",
    rarity: "rare",
    collection: "Yokai Gecesi",
  },
  {
    id: "fx_fireflies",
    kind: "profile_effect",
    title: "Ateş Böcekleri",
    description: "Yaz gecesi tarlasında dolaşan, nefes alır gibi yanıp sönen yeşil ışıklar.",
    priceCredits: 560,
    value: "pfx_fireflies",
    rarity: "epic",
    collection: "Sakin Bahçe",
  },
  {
    id: "fx_petals",
    kind: "profile_effect",
    title: "Hanami",
    description: "Profilinin üzerinde dans eden pembe taç yaprakları.",
    priceCredits: 640,
    value: "pfx_petals",
    rarity: "epic",
    collection: "Sakura Mevsimi",
  },
  {
    id: "fx_void",
    kind: "profile_effect",
    title: "Boşluk Yankısı",
    description: "Profilin kenarlarından içeri süzülen mor bir boşluk ve kırılan ışık çizgileri.",
    priceCredits: 1100,
    value: "pfx_void",
    rarity: "mythic",
    collection: "Efsane Ruhlar",
  },

  /* ---- Animasyonlu bannerlar ---- */
  {
    id: "banner_crimson_dusk",
    kind: "profile_banner",
    title: "Kızıl Alacakaranlık",
    description: "Ufukta batan güneşin kızıl ve mor katmanları yavaşça kayar.",
    priceCredits: 300,
    value: "banner_crimson_dusk",
    rarity: "rare",
    collection: "Mürekkep Ustaları",
  },
  {
    id: "banner_ink_wash",
    kind: "profile_banner",
    title: "Mürekkep Yıkaması",
    description: "Kâğıda yayılan siyah mürekkebin gri tonları; sade ve edebi.",
    priceCredits: 340,
    value: "banner_ink_wash",
    rarity: "rare",
    collection: "Mürekkep Ustaları",
  },
  {
    id: "banner_neon_shrine",
    kind: "profile_banner",
    title: "Neon Tapınak",
    description: "Geleneksel torii siluetinin neon tabelalarla kesiştiği fütüristik kapak.",
    priceCredits: 580,
    value: "banner_neon_shrine",
    rarity: "epic",
    collection: "Neon Gece",
  },
  {
    id: "banner_sakura_night",
    kind: "profile_banner",
    title: "Sakura Gecesi",
    description: "Ay ışığında açan kiraz çiçekleri ve karanlık gökyüzünde süzülen yapraklar.",
    priceCredits: 600,
    value: "banner_sakura_night",
    rarity: "epic",
    collection: "Sakura Mevsimi",
  },

  /* ---- İsim efektleri ---- */
  {
    id: "name_ember",
    kind: "name_effect",
    title: "Kor Harfler",
    description: "İsminin harfleri arasından turuncu kor parçacıkları yükselir.",
    priceCredits: 320,
    value: "name_ember",
    rarity: "rare",
    collection: "Yokai Gecesi",
  },
  {
    id: "name_frost",
    kind: "name_effect",
    title: "Buz Kristali",
    description: "Soluk mavi bir kırağıyla kaplanan, keskin kenarlı isim.",
    priceCredits: 300,
    value: "name_frost",
    rarity: "rare",
    collection: "Kış Sessizliği",
  },
  {
    id: "name_rose",
    kind: "name_effect",
    title: "Gül Kurusu",
    description: "İsminin üzerinden akan kadife pembe bir ışık.",
    priceCredits: 540,
    value: "name_rose",
    rarity: "epic",
    collection: "Sakura Mevsimi",
  },
  {
    id: "name_chrome",
    kind: "name_effect",
    title: "Krom Yansıma",
    description: "Metalik gri ve beyaz arasında kayan, soğuk ve prestijli bir isim.",
    priceCredits: 920,
    value: "name_chrome",
    rarity: "mythic",
    collection: "Neon Gece",
  },

  /* ---- İsim fontları ---- */
  {
    id: "font_mono",
    kind: "name_font",
    title: "Terminal",
    description: "Eşit genişlikli, teknik bir isim tipografisi.",
    priceCredits: 100,
    value: "mono",
    rarity: "common",
    collection: "Yazı Atölyesi",
  },
  {
    id: "font_condensed",
    kind: "name_font",
    title: "Afiş",
    description: "Sinema afişlerinden fırlamış, dar ve güçlü bir başlık fontu.",
    priceCredits: 120,
    value: "condensed",
    rarity: "common",
    collection: "Yazı Atölyesi",
  },
  {
    id: "font_hand",
    kind: "name_font",
    title: "El Yazısı",
    description: "Mektup kenarına düşülmüş not gibi samimi, el yazısı bir isim.",
    priceCredits: 140,
    value: "hand",
    rarity: "common",
    collection: "Yazı Atölyesi",
  },

  /* ---- Profil plaketleri ---- */
  {
    id: "plaque_ronin",
    kind: "profile_plaque",
    title: "Ronin",
    description: "Efendisiz bir kılıç ustası; profiline sade, gri bir mühür ekler.",
    priceCredits: 260,
    value: "ink",
    rarity: "rare",
    collection: "Rütbeler",
  },
  {
    id: "plaque_shinigami",
    kind: "profile_plaque",
    title: "Şinigami",
    description: "Ruhların rehberi; koyu mor, ince çerçeveli bir plaket.",
    priceCredits: 500,
    value: "violet",
    rarity: "epic",
    collection: "Rütbeler",
  },
  {
    id: "plaque_kitsune",
    kind: "profile_plaque",
    title: "Kitsune",
    description: "Dokuz kuyruklu tilki; sıcak altın tonlarında bir plaket.",
    priceCredits: 540,
    value: "gold",
    rarity: "epic",
    collection: "Rütbeler",
  },
  {
    id: "plaque_titan",
    kind: "profile_plaque",
    title: "Titan Avcısı",
    description: "Duvarların ötesine geçenler için bronz ve yeşil bir nişan.",
    priceCredits: 880,
    value: "bronze",
    rarity: "mythic",
    collection: "Rütbeler",
  },

  /* ---- Animasyonlu rozetler ---- */
  {
    id: "flair_sakura",
    kind: "animated_badge",
    title: "Sakura Mührü",
    description: "İsminin yanında dönen, beş yapraklı pembe bir çiçek mührü.",
    priceCredits: 300,
    value: "sakura",
    rarity: "rare",
    collection: "Rütbeler",
  },
  {
    id: "flair_blade",
    kind: "animated_badge",
    title: "Çelik Mühür",
    description: "İki çapraz kılıcın oluşturduğu, parıldayan gümüş bir amblem.",
    priceCredits: 520,
    value: "blade",
    rarity: "epic",
    collection: "Rütbeler",
  },
  {
    id: "flair_fox",
    kind: "animated_badge",
    title: "Tilki Mührü",
    description: "Kuyruğu ateşten örülmüş küçük bir tilki; isminin yanında nefes alır.",
    priceCredits: 560,
    value: "fox",
    rarity: "epic",
    collection: "Yokai Gecesi",
  },
  {
    id: "flair_titan",
    kind: "animated_badge",
    title: "Duvar Mührü",
    description: "Üç katmanlı duvarın madalyonu; en üst rütbenin işareti.",
    priceCredits: 950,
    value: "titan",
    rarity: "mythic",
    collection: "Efsane Ruhlar",
  },

  /* ---- Karakter fotoğrafları ---- */
  {
    id: "avatar_levi",
    kind: "avatar",
    title: "Levi Ackerman",
    description: "İnsanlığın en güçlü askeri; soğukkanlı ve keskin.",
    priceCredits: 220,
    value: "/avatars/45627.webp",
    rarity: "rare",
    collection: "Karakterler",
  },
  {
    id: "avatar_frieren",
    kind: "avatar",
    title: "Frieren",
    description: "Zamanın ötesinde yaşayan sakin elf büyücü.",
    priceCredits: 200,
    value: "/avatars/176754.webp",
    rarity: "rare",
    collection: "Karakterler",
  },
  {
    id: "avatar_makima",
    kind: "avatar",
    title: "Makima",
    description: "Kontrol şeytanı; gülümsemesi kadar sakin, o kadar tehlikeli.",
    priceCredits: 210,
    value: "/avatars/137080.webp",
    rarity: "rare",
    collection: "Karakterler",
  },
  {
    id: "avatar_anya",
    kind: "avatar",
    title: "Anya Forger",
    description: "Dünyanın en tatlı telepatı; profiline biraz neşe katar.",
    priceCredits: 180,
    value: "/avatars/138100.png",
    rarity: "common",
    collection: "Karakterler",
  },
];

const LEGACY_ITEMS_ALL: readonly LegacyMarketItem[] = [...LEGACY_MARKET_ITEMS, ...PREMIUM_LEGACY_ITEMS];

export function getMarketItem(id: string): MarketItemDefinition | null {
  const current = MARKET_ITEMS.find((item) => item.id === id);
  if (current) return current;
  const legacy = LEGACY_ITEMS_ALL.find((item) => item.id === id);
  return legacy ? { ...legacy, rarity: legacy.rarity ?? "common", collection: legacy.collection ?? "Arşiv" } : null;
}

/** Eski katalogdaki bir öğe market vitrinine dâhil edilmez ama sahiplik kaydı korunur. */
export function isLegacyMarketItem(id: string): boolean {
  return LEGACY_ITEMS_ALL.some((item) => item.id === id);
}

/** Raflardaki öğeler: arşiv türleri (gradyan, vitrin yuvası) satılmaz. */
export function marketShelfItems(): MarketItemDefinition[] {
  return MARKET_ITEMS.filter((item) => (MARKET_SHELF_KINDS as readonly string[]).includes(item.kind));
}

export type PurchaseError = "not_found" | "already_owned" | "insufficient_credits";

/** Satın alma isteğinin geçerli olup olmadığını (bakiyeyle birlikte) kontrol eder. Uygulama sunucudadır. */
export function planPurchase(
  itemId: string,
  balanceCredits: number,
  alreadyOwned: boolean,
): Result<MarketItemDefinition, PurchaseError> {
  // Yalnızca vitrindeki katalog satılır; arşiv öğeleri sahiplik kaydı için çözülür ama satın alınamaz.
  const item = MARKET_ITEMS.find((entry) => entry.id === itemId);
  if (!item) return fail("not_found");
  if (alreadyOwned) return fail("already_owned");
  if (balanceCredits < item.priceCredits) return fail("insufficient_credits");
  return ok(item);
}
