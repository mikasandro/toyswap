export interface FrenchCity {
  name: string;
  label: string;
  postalCode: string;
  latitude: number;
  longitude: number;
}

/** Grandes villes françaises — liste fermée pour éviter les fautes de saisie. */
export const FRENCH_CITIES: FrenchCity[] = [
  { name: "Aix-en-Provence", label: "Aix-en-Provence (13)", postalCode: "13100", latitude: 43.5297, longitude: 5.4474 },
  { name: "Ajaccio", label: "Ajaccio (2A)", postalCode: "20000", latitude: 41.9192, longitude: 8.7386 },
  { name: "Amiens", label: "Amiens (80)", postalCode: "80000", latitude: 49.8941, longitude: 2.2958 },
  { name: "Angers", label: "Angers (49)", postalCode: "49000", latitude: 47.4784, longitude: -0.5632 },
  { name: "Annecy", label: "Annecy (74)", postalCode: "74000", latitude: 45.8992, longitude: 6.1294 },
  { name: "Antibes", label: "Antibes (06)", postalCode: "06600", latitude: 43.5808, longitude: 7.1239 },
  { name: "Argenteuil", label: "Argenteuil (95)", postalCode: "95100", latitude: 48.9472, longitude: 2.2467 },
  { name: "Avignon", label: "Avignon (84)", postalCode: "84000", latitude: 43.9493, longitude: 4.8055 },
  { name: "Bayonne", label: "Bayonne (64)", postalCode: "64100", latitude: 43.4929, longitude: -1.4748 },
  { name: "Besançon", label: "Besançon (25)", postalCode: "25000", latitude: 47.2378, longitude: 6.0241 },
  { name: "Bordeaux", label: "Bordeaux (33)", postalCode: "33000", latitude: 44.8378, longitude: -0.5792 },
  { name: "Boulogne-Billancourt", label: "Boulogne-Billancourt (92)", postalCode: "92100", latitude: 48.8352, longitude: 2.2413 },
  { name: "Brest", label: "Brest (29)", postalCode: "29200", latitude: 48.3905, longitude: -4.4861 },
  { name: "Caen", label: "Caen (14)", postalCode: "14000", latitude: 49.1829, longitude: -0.3707 },
  { name: "Calais", label: "Calais (62)", postalCode: "62100", latitude: 50.9513, longitude: 1.8587 },
  { name: "Cannes", label: "Cannes (06)", postalCode: "06400", latitude: 43.5528, longitude: 7.0174 },
  { name: "Chambéry", label: "Chambéry (73)", postalCode: "73000", latitude: 45.5646, longitude: 5.9178 },
  { name: "Clermont-Ferrand", label: "Clermont-Ferrand (63)", postalCode: "63000", latitude: 45.7772, longitude: 3.087 },
  { name: "Colmar", label: "Colmar (68)", postalCode: "68000", latitude: 48.0795, longitude: 7.3585 },
  { name: "Dijon", label: "Dijon (21)", postalCode: "21000", latitude: 47.322, longitude: 5.0415 },
  { name: "Dunkerque", label: "Dunkerque (59)", postalCode: "59140", latitude: 51.0343, longitude: 2.3772 },
  { name: "Grenoble", label: "Grenoble (38)", postalCode: "38000", latitude: 45.1885, longitude: 5.7245 },
  { name: "La Rochelle", label: "La Rochelle (17)", postalCode: "17000", latitude: 46.1603, longitude: -1.1511 },
  { name: "Le Havre", label: "Le Havre (76)", postalCode: "76600", latitude: 49.4944, longitude: 0.1079 },
  { name: "Le Mans", label: "Le Mans (72)", postalCode: "72000", latitude: 48.0077, longitude: 0.1984 },
  { name: "Lille", label: "Lille (59)", postalCode: "59000", latitude: 50.6292, longitude: 3.0573 },
  { name: "Limoges", label: "Limoges (87)", postalCode: "87000", latitude: 45.8336, longitude: 1.2611 },
  { name: "Lyon", label: "Lyon (69)", postalCode: "69000", latitude: 45.764, longitude: 4.8357 },
  { name: "Marseille", label: "Marseille (13)", postalCode: "13000", latitude: 43.2965, longitude: 5.3698 },
  { name: "Metz", label: "Metz (57)", postalCode: "57000", latitude: 49.1193, longitude: 6.1757 },
  { name: "Montpellier", label: "Montpellier (34)", postalCode: "34000", latitude: 43.6108, longitude: 3.8767 },
  { name: "Montreuil", label: "Montreuil (93)", postalCode: "93100", latitude: 48.8618, longitude: 2.4465 },
  { name: "Mulhouse", label: "Mulhouse (68)", postalCode: "68100", latitude: 47.7508, longitude: 7.3359 },
  { name: "Nancy", label: "Nancy (54)", postalCode: "54000", latitude: 48.6921, longitude: 6.1844 },
  { name: "Nantes", label: "Nantes (44)", postalCode: "44000", latitude: 47.2184, longitude: -1.5536 },
  { name: "Nice", label: "Nice (06)", postalCode: "06000", latitude: 43.7102, longitude: 7.262 },
  { name: "Nîmes", label: "Nîmes (30)", postalCode: "30000", latitude: 43.8367, longitude: 4.3601 },
  { name: "Orléans", label: "Orléans (45)", postalCode: "45000", latitude: 47.9029, longitude: 1.9093 },
  { name: "Paris", label: "Paris (75)", postalCode: "75000", latitude: 48.8566, longitude: 2.3522 },
  { name: "Pau", label: "Pau (64)", postalCode: "64000", latitude: 43.2951, longitude: -0.3708 },
  { name: "Perpignan", label: "Perpignan (66)", postalCode: "66000", latitude: 42.6886, longitude: 2.8948 },
  { name: "Poitiers", label: "Poitiers (86)", postalCode: "86000", latitude: 46.5802, longitude: 0.3404 },
  { name: "Reims", label: "Reims (51)", postalCode: "51100", latitude: 49.2583, longitude: 4.0317 },
  { name: "Rennes", label: "Rennes (35)", postalCode: "35000", latitude: 48.1173, longitude: -1.6778 },
  { name: "Rouen", label: "Rouen (76)", postalCode: "76000", latitude: 49.4432, longitude: 1.0993 },
  { name: "Saint-Denis", label: "Saint-Denis (93)", postalCode: "93200", latitude: 48.9362, longitude: 2.3574 },
  { name: "Saint-Étienne", label: "Saint-Étienne (42)", postalCode: "42000", latitude: 45.4397, longitude: 4.3872 },
  { name: "Saint-Nazaire", label: "Saint-Nazaire (44)", postalCode: "44600", latitude: 47.273, longitude: -2.2137 },
  { name: "Strasbourg", label: "Strasbourg (67)", postalCode: "67000", latitude: 48.5734, longitude: 7.7521 },
  { name: "Toulon", label: "Toulon (83)", postalCode: "83000", latitude: 43.1242, longitude: 5.928 },
  { name: "Toulouse", label: "Toulouse (31)", postalCode: "31000", latitude: 43.6047, longitude: 1.4442 },
  { name: "Tours", label: "Tours (37)", postalCode: "37000", latitude: 47.3941, longitude: 0.6848 },
  { name: "Troyes", label: "Troyes (10)", postalCode: "10000", latitude: 48.2973, longitude: 4.0744 },
  { name: "Valence", label: "Valence (26)", postalCode: "26000", latitude: 44.9334, longitude: 4.8924 },
  { name: "Vannes", label: "Vannes (56)", postalCode: "56000", latitude: 47.6582, longitude: -2.7608 },
  { name: "Versailles", label: "Versailles (78)", postalCode: "78000", latitude: 48.8014, longitude: 2.1301 },
  { name: "Villeurbanne", label: "Villeurbanne (69)", postalCode: "69100", latitude: 45.766, longitude: 4.8795 },
];

/** Villes populaires affichées avant la recherche (toutes les communes via l’API). */
export const POPULAR_CITIES: FrenchCity[] = FRENCH_CITIES;
