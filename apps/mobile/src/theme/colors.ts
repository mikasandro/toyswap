export const colors = {
  coral: "#FF6B6B",
  mint: "#4ECDC4",
  sunshine: "#FFE66D",
  eco: "#95E1A3",
  deep: "#2D3436",
  slate: "#636E72",
  cloud: "#F7F9FC",
  white: "#FFFFFF",
  error: "#E17055",
  success: "#00B894",
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 16, lg: 24, pill: 999 } as const;

export const CATEGORY_LABELS: Record<string, string> = {
  peluches: "Peluches",
  jeux_construction: "Construction",
  jeux_societe: "Jeux de société",
  vehicules: "Véhicules",
  poupees: "Poupées",
  sport: "Sport",
  creatif: "Créatif",
  education: "Éducatif",
  exterieur: "Extérieur",
  autre: "Autre",
};

export const CONDITION_LABELS: Record<string, string> = {
  neuf: "Neuf",
  tres_bon: "Très bon état",
  bon: "Bon état",
  correct: "Correct",
  usure: "Usure visible",
};
