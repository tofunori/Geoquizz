import { atelierPage, atelierStore } from "./atelier/module.js";
import { classPage, classStore } from "./classe/module.js";
import { handleBank, privateTools, details } from "./banque.js";
import { DurableObject } from "cloudflare:workers";
import { live, handleLive } from "./live.js";
import { plugin } from "./oauth.js";
import { refusal, handleAccess } from "./acces.js";
import HOST from "./host.html";
import PLAY from "./play.html";
import COMMON from "./common.txt";
import FOX from "./renard.txt";
import STYLE from "./style.txt";
import BUILD from "./build.txt";
import CORRIGE from "./corrige.html";
import EVAL from "./eval.html";
import EVALPROF from "./evalprof.html";
import { settings, deadline, finish, validRules, report, extras } from "./evaluation.js";
import RESULTS from "./resultats.txt";
import { AFRIQUE, EQUATEUR, GRANDE_BARRIERE, BAIKAL, LACS_ASIE, distZone } from "./zones.js";
import EVALQ from "./evalq.js";

const CLIMAT = {
  "Trois-Rivières (Québec)": { t: [-9.9, -8.5, -3.1, 4.6, 12.6, 18.1, 20.9, 19.9, 15.5, 8.5, 1.8, -5.3], p: [83.1, 65.9, 76.3, 87.3, 83.4, 104.5, 124.5, 95.7, 96.9, 100.5, 88.0, 94.7], src: "Environnement et Changement climatique Canada, normales 1991 à 2020" },
  "Quito (Équateur)": { t: [13.9, 13.9, 14.1, 14.1, 14.2, 14.2, 14.3, 14.5, 14.5, 14.2, 13.8, 13.9], p: [81.3, 109.1, 142.4, 168.2, 120.5, 41.3, 22.0, 31.5, 69.4, 112.1, 108.5, 93.6], src: "Organisation météorologique mondiale, normales 1991 à 2020" },
  "Athènes (Grèce)": { t: [10.2, 10.8, 13.1, 16.7, 21.8, 26.6, 29.3, 29.4, 25.0, 20.3, 15.6, 11.6], p: [55.6, 44.4, 45.6, 27.6, 20.7, 11.6, 10.7, 5.4, 25.8, 38.6, 70.8, 76.3], src: "Observatoire national d'Athènes, normales 1991 à 2020" },
  "Kuujjuaq (Nunavik)": { t: [-23.3, -23.1, -16.9, -8.4, 1.2, 7.8, 12.5, 11.8, 6.7, 0.8, -7.2, -16.2], p: [30.7, 29.3, 31.6, 27.4, 31.5, 51.1, 75.2, 75.9, 87.8, 57.0, 43.8, 36.9], src: "Environnement et Changement climatique Canada, normales 1991 à 2020" },
  "Le Caire (Égypte)": { t: [14.4, 15.6, 18.3, 21.8, 25.6, 28.2, 29.1, 29.2, 27.6, 24.6, 20.0, 15.9], p: [4.8, 3.8, 6.3, 1.3, 0.2, 0, 0, 0, 0, 0.7, 4.3, 3.4], src: "NOAA, normales 1991 à 2020" }
};
const Q1 = [
  { type: "clic", kind: "Clic sur la carte", q: "Où est le mont Saint Helens ?", lat: 46.20, lon: -122.18, proj: { type: "geoConicConformal", parallels: [33, 45], rotate: [98, 0], region: [-128, 26, -66, 54], name: "Projection conique conforme de Lambert" }, tol: 90, max: 1125, dur: 30, why: "Le volcan est dans la chaîne des Cascades, dans le sud de l'État de Washington." },
  { type: "clic", kind: "Coordonnées", q: "Place le point 46,35° N, 72,55° O.", lat: 46.35, lon: -72.55, proj: { type: "geoConicConformal", parallels: [46, 60], rotate: [68.5, 0], region: [-82, 41, -56, 55], name: "Projection conique conforme de Lambert, parallèles du Québec" }, grat: 5, tol: 60, max: 750, dur: 30, why: "C'est Trois-Rivières. La latitude se lit vers le nord à partir de l'équateur, la longitude vers l'ouest à partir de Greenwich." },
  { type: "num", kind: "Échelle", q: "Sur une carte au 1 : 50 000, deux refuges sont à 6 cm l'un de l'autre. Quelle est la distance réelle ?", unit: "km", ans: 3, dur: 45, why: "1 cm sur la carte vaut 50 000 cm sur le terrain, donc 0,5 km. 6 cm valent 3 km." },
  { type: "climat", kind: "Climatogramme mystère", q: "À quelle ville appartient ce climatogramme ?", ville: "Kuujjuaq (Nunavik)", dur: 30, why: "Six mois sous zéro, un été court et frais, peu de précipitations. C'est un climat subarctique." },
  { type: "clic", kind: "Clic sur la carte", q: "Où est le delta du Gange et du Brahmapoutre ?", lat: 22.7, lon: 90.4, proj: { type: "geoAzimuthalEqualArea", rotate: [-86, -22], region: [64, 6, 108, 38], name: "Projection azimutale équivalente de Lambert" }, tol: 90, max: 1125, dur: 30, why: "Le delta s'ouvre sur le golfe du Bengale. Il couvre une grande partie du sud du Bangladesh et déborde en Inde, au Bengale-Occidental." },
  { type: "qcm", kind: "Coordonnées", q: "Quelles sont les coordonnées du point marqué ?", point: { lat: 0, lon: -78 }, proj: { type: "geoMercator", region: [-112, -27, -44, 27], name: "Projection de Mercator" }, grat: 10, choices: ["0°, 78° O", "0°, 78° E", "0°, 68° O", "0°, 88° O"], ans: 0, dur: 20, why: "Le point est sur l'équateur, donc à 0° de latitude, et à l'ouest de Greenwich. C'est tout près de Quito." },
  { type: "num", kind: "Échelle", q: "Sur une carte, 2 cm représentent 5 km sur le terrain. Quelle est l'échelle ?", prefix: "1 :", ans: 250000, dur: 45, why: "5 km font 500 000 cm. 2 cm pour 500 000 cm donnent 1 cm pour 250 000 cm." },
  { type: "climat", kind: "Climatogramme mystère", q: "À quelle ville appartient ce climatogramme ?", ville: "Athènes (Grèce)", dur: 30, why: "Été chaud et sec, pluies en hiver. C'est la signature du climat méditerranéen." },
  { type: "clic", kind: "Coordonnées", q: "Place le point 33,9° S, 18,4° E.", lat: -33.9, lon: 18.4, proj: { type: "geoAzimuthalEqualArea", rotate: [-20, 0], region: [-24, -38, 58, 38], fit: "contain", name: "Projection azimutale équivalente de Lambert" }, grat: 10, tol: 90, max: 1125, dur: 30, why: "C'est Le Cap, en Afrique du Sud. Sud et est, donc sous l'équateur et à droite de Greenwich." },
  { type: "climat", kind: "Climatogramme mystère", q: "À quelle ville appartient ce climatogramme ?", ville: "Quito (Équateur)", dur: 30, why: "La température ne bouge presque pas de l'année. On est sur l'équateur, et l'altitude (2 850 m) explique la fraîcheur." }
];
const W = (type, extra) => ({ type, sphere: true, name: "", ...extra });
const CONS = ["Les angles", "Les surfaces", "Les distances", "Rien du tout"];
const Q2 = [
  { type: "qcm", kind: "Projections", q: "Quelle est cette projection ?", proj: W("geoMercator"), tissot: true, choices: ["Mercator", "Miller", "Plate carrée", "Equal Earth"], ans: 0, dur: 20, why: "Grille de lignes droites et hautes latitudes énormément agrandies, mais les cercles restent ronds : elle est conforme. Celle de Miller, qui lui ressemble, écrase un peu les cercles." },
  { type: "qcm", kind: "Déformations", q: "Les cercles restent ronds, mais ils grossissent vers les pôles. Que conserve cette projection ?", proj: W("geoMercator"), tissot: true, choices: CONS, ans: 0, dur: 20, why: "Des cercles qui restent ronds indiquent une projection conforme. Elle conserve les angles et les formes locales, pas les surfaces." },
  { type: "qcm", kind: "Déformations", q: "Ici, les cercles s'écrasent en ellipses, mais gardent tous la même aire. Que conserve cette projection ?", proj: W("geoEqualEarth"), tissot: true, choices: CONS, ans: 1, dur: 20, why: "C'est la projection Equal Earth, une projection équivalente. Elle conserve les surfaces et déforme les formes vers les bords." },
  { type: "clic", kind: "Clic sur la carte", q: "Le Groenland paraît ici aussi grand que l'Afrique. Clique sur celui qui est vraiment 14 fois plus grand.", lat: 2, lon: 20, zone: AFRIQUE, proj: W("geoMercator", { name: "Projection de Mercator" }), tol: 200, max: 600, dur: 30, why: "L'Afrique couvre environ 30 millions de km², le Groenland environ 2,2 millions. Mercator agrandit les hautes latitudes." },
  { type: "num", kind: "Échelle", q: "Sur une carte au 1 : 20 000, une piste mesure 8 cm. Quelle est sa longueur réelle ?", unit: "km", ans: 1.6, dur: 45, why: "1 cm vaut 20 000 cm, donc 200 m. 8 cm valent 1 600 m, soit 1,6 km." },
  { type: "qcm", kind: "Projections", q: "Cette projection centrée sur le pôle Nord figure sur l'emblème de l'ONU. Laquelle est-ce ?", proj: W("geoAzimuthalEquidistant", { rotate: [0, -90] }), choices: ["Azimutale équidistante", "Mercator", "Conique conforme de Lambert", "Equal Earth"], ans: 0, dur: 20, why: "Les distances mesurées à partir du centre sont exactes. L'Antarctique, lui, s'étire sur tout le pourtour." },
  { type: "qcm", kind: "Projections", q: "La Terre vue comme depuis l'espace. Quelle est cette projection ?", proj: W("geoOrthographic", { rotate: [72.5, -46] }), choices: ["Orthographique", "Azimutale équidistante", "Stéréographique", "Azimutale équivalente de Lambert"], ans: 0, dur: 20, why: "La projection orthographique montre un seul hémisphère, comme une photo prise de très loin." },
  { type: "num", kind: "Coordonnées", q: "Trois-Rivières est à 72,55° O. Dans quel fuseau UTM se trouve la ville ?", prefix: "Fuseau", ans: 18, dur: 45, why: "Chaque fuseau couvre 6° de longitude. Le fuseau 18 va de 78° O à 72° O." },
  { type: "qcm", kind: "Projections", q: "Quelle projection utilisent Google Maps et OpenStreetMap ?", proj: W("geoMercator"), choices: ["Web Mercator", "Mercator transverse (UTM)", "Plate carrée", "Miller"], ans: 0, dur: 20, why: "Web Mercator (EPSG:3857) garde les formes à tous les niveaux de zoom, ce qui convient aux tuiles. Elle exagère les surfaces loin de l'équateur." },
  { type: "clic", kind: "Coordonnées", q: "Sur cette carte Equal Earth, place le point 30° S, 60° E.", lat: -30, lon: 60, proj: W("geoEqualEarth", { name: "Projection Equal Earth" }), grat: 30, tol: 240, max: 2625, dur: 30, why: "Sud, donc sous l'équateur. Est, donc à droite de Greenwich. Le point tombe dans l'océan Indien, au sud-est de Madagascar." }
];
const SA = {
  "032": { n: "Argentine", pop: 45.5, dens: 16.6, lang: 0 }, "068": { n: "Bolivie", pop: 12.2, dens: 11.1, lang: 0 },
  "076": { n: "Brésil", pop: 211.1, dens: 25.2, lang: 1 }, "152": { n: "Chili", pop: 19.7, dens: 26.3, lang: 0 },
  "170": { n: "Colombie", pop: 52.3, dens: 46.6, lang: 0 }, "218": { n: "Équateur", pop: 18.0, dens: 71.8, lang: 0 },
  "328": { n: "Guyana", pop: 0.8, dens: 3.9, lang: 2 }, "600": { n: "Paraguay", pop: 6.8, dens: 17.1, lang: 0 },
  "604": { n: "Pérou", pop: 33.8, dens: 26.2, lang: 0 }, "740": { n: "Suriname", pop: 0.6, dens: 3.9, lang: 3 },
  "858": { n: "Uruguay", pop: 3.4, dens: 19.4, lang: 0 }, "862": { n: "Venezuela", pop: 28.3, dens: 32.0, lang: 0 }
};
const AMS = { type: "geoAzimuthalEqualArea", rotate: [60, 20], region: [-96, -56, -22, 13], fit: "contain", name: "Projection azimutale équivalente de Lambert" };
const VV = ["La taille", "La valeur, du clair au foncé", "La couleur", "La forme"];
const Q3 = [
  { type: "qcm", kind: "Variables visuelles", q: "Cette carte montre la population des pays. Quelle variable visuelle porte l'information ?", proj: AMS, thema: { mode: "circ" }, choices: VV, ans: 0, dur: 20, why: "Plus le cercle est grand, plus le pays est peuplé. La taille est la variable visuelle qui traduit le mieux une quantité." },
  { type: "qcm", kind: "Variables visuelles", q: "Cette carte montre la densité de population. Quelle variable visuelle porte l'information ?", proj: AMS, thema: { mode: "chor", v: "dens", pal: "seq" }, choices: VV, ans: 1, dur: 20, why: "Une seule teinte, du clair au foncé. La valeur traduit un ordre, du moins dense au plus dense." },
  { type: "qcm", kind: "Carte ratée", q: "Cette carte colore chaque pays selon sa population totale. Quelle est l'erreur ?", proj: AMS, thema: { mode: "chor", v: "pop", pal: "seq" }, choices: ["Un total se montre avec des cercles proportionnels", "Il manque la rose des vents", "Les couleurs sont trop foncées", "Rien, la carte est bonne"], ans: 0, dur: 30, why: "Un aplat de couleur convient à un rapport, comme des habitants par km². Avec un total, les grands pays ressortent seulement parce qu'ils sont grands." },
  { type: "qcm", kind: "Carte ratée", q: "Cette carte montre encore la densité de population. Qu'est-ce qui cloche ?", proj: AMS, thema: { mode: "chor", v: "dens", pal: "arc" }, choices: ["Les couleurs n'ont pas d'ordre, on ne voit pas le plus et le moins", "Il y a trop peu de classes", "La carte devrait être en noir et blanc", "Rien, la carte est bonne"], ans: 0, dur: 30, why: "Des teintes différentes séparent des catégories, elles ne classent pas. Pour une donnée ordonnée, on garde une teinte qui va du clair au foncé." },
  { type: "qcm", kind: "Palettes", q: "On cartographie des écarts de température à la normale, avec des valeurs négatives et positives. Quelle palette convient ?", fig: "pal", choices: ["Palette 1", "Palette 2", "Palette 3", "Palette 4"], ans: 1, dur: 30, why: "Une palette divergente oppose deux teintes de part et d'autre d'une valeur neutre, ici zéro." },
  { type: "qcm", kind: "Variables visuelles", q: "Cette carte montre la langue officielle principale, une information sans ordre. Quelle variable visuelle porte l'information ?", proj: AMS, thema: { mode: "cat" }, choices: VV, ans: 2, dur: 20, why: "Des teintes bien distinctes séparent des catégories sans laisser croire que l'une vaut plus que l'autre." },
  { type: "qcm", kind: "Implantation", q: "Sur cette carte, les cercles sont des figurés de quelle implantation ?", proj: AMS, thema: { mode: "circ" }, choices: ["Ponctuelle", "Linéaire", "Zonale"], ans: 0, dur: 20, why: "Un figuré placé en un point est en implantation ponctuelle. Une rivière est en implantation linéaire, une forêt en implantation zonale." },
  { type: "clic", kind: "Lire la légende", q: "Clique sur le pays le plus densément peuplé.", lat: -1.4, lon: -78.4, zone: EQUATEUR, proj: AMS, thema: { mode: "chor", v: "dens", pal: "seq" }, tol: 25, max: 90, dur: 30, why: "L'Équateur, avec environ 72 habitants par km² en 2022. La couleur la plus foncée désigne la classe la plus élevée." },
  { type: "num", kind: "Cercles proportionnels", q: "Une ville a 4 fois plus d'habitants qu'une autre. Sur une carte en cercles proportionnels, son rayon est combien de fois plus grand ?", unit: "fois", ans: 2, dur: 45, why: "C'est la surface du cercle qui est proportionnelle à la quantité. La surface varie avec le carré du rayon, donc 4 fois la surface donne 2 fois le rayon." },
  { type: "qcm", kind: "Carte ratée", q: "Que manque-t-il à cette carte pour qu'on puisse la lire ?", proj: AMS, thema: { mode: "chor", v: "dens", pal: "seq", noleg: true }, choices: ["La légende", "La rose des vents", "Le quadrillage", "Le nom des océans"], ans: 0, dur: 20, why: "Sans légende, on ne sait ni ce que la carte mesure ni ce que valent les couleurs. Jacques Bertin a décrit ces règles dans Sémiologie graphique, en 1967." }
];
const T = (key, lat, lon, wkm, eq, idx, x) => ({ key, lat, lon, wkm, eq, idx, ...x });
const TH = T("topo-hilaire-1", 45.552, -73.162, 8, 20, 5), TF = T("topo-fuji-1", 35.36, 138.73, 30, 100, 5), TG = T("topo-saguenay-1", 48.32, -70.43, 12, 50, 2);
const TP = T("topo-pingualuit-1", 61.278, -73.66, 8, 10, 5, { lake: { lat: 61.275, lon: -73.66, alt: 470 } }), TA = T("topo-albert-1", 48.915, -66.195, 12, 50, 2), TC = T("topo-canyon-1", 36.10, -112.11, 16, 50, 5);
const Q4 = [
  { type: "qcm", kind: "Courbes de niveau", q: "Que relie une courbe de niveau ?", topo: TH, choices: ["Des points de même altitude", "Des points de même pente", "Des points à égale distance du sommet", "Des points de même type de sol"], ans: 0, dur: 20, why: "Tous les points d'une même courbe sont à la même altitude. Ici, c'est le mont Saint-Hilaire, en Montérégie." },
  { type: "qcm", kind: "Formes du terrain", q: "Des courbes en cercles, de plus en plus serrées vers le centre. Quelle forme de terrain ?", topo: TF, choices: ["Un volcan en forme de cône", "Un cratère creux", "Une vallée", "Un plateau"], ans: 0, dur: 20, why: "L'altitude monte vers le centre et la pente se raidit près du sommet. C'est le mont Fuji, au Japon, 3 776 m." },
  { type: "num", kind: "Équidistance", q: "Les courbes épaisses sont cotées tous les 100 m. Quelle est l'équidistance des courbes ?", topo: { ...TH, noeq: true }, unit: "m", ans: 20, dur: 45, why: "Entre deux courbes épaisses, on compte cinq intervalles. 100 m divisés par 5 donnent 20 m." },
  { type: "clic", kind: "Clic sur la carte", q: "Clique sur un sommet qui dépasse 400 m.", topo: TH, lat: 45.5503, lon: -73.1724, zone: [[[45.5503, -73.1724]], [[45.5567, -73.1640]], [[45.5619, -73.1665]]], tol: 0.2, max: 0.7, dur: 40, why: "Une courbe épaisse revient tous les 100 m. À partir de celle de 300 m, monte de cinq courbes : la petite courbe épaisse fermée est à 400 m. Trois sommets du mont Saint-Hilaire la dépassent sur cette carte, et les trois sont acceptés." },
  { type: "qcm", kind: "Pente", q: "Où la pente est-elle la plus raide ?", topo: { ...TG, pts: [{ l: "A", lat: 48.341, lon: -70.4574 }, { l: "B", lat: 48.3001, lon: -70.4051 }] }, choices: ["Au point A", "Au point B", "C'est pareil aux deux points"], ans: 0, dur: 20, why: "Des courbes serrées indiquent une pente forte, des courbes espacées une pente douce. Le point A est sur une paroi du fjord du Saguenay." },
  { type: "qcm", kind: "Formes du terrain", q: "Les courbes forment un anneau surélevé autour d'un lac rond. Quelle forme de terrain ?", topo: TP, choices: ["Un cratère", "Une colline", "Un canyon", "Un delta"], ans: 0, dur: 20, why: "Le rebord est plus haut que le plateau autour, et un lac occupe le fond. C'est le cratère des Pingualuit, au Nunavik, creusé par une météorite." },
  { type: "qcm", kind: "Lire une altitude", q: "Une randonneuse est entre la courbe de 300 m et la courbe de 320 m. Quelle altitude est possible ?", topo: TH, choices: ["312 m", "295 m", "325 m", "340 m"], ans: 0, dur: 20, why: "Entre deux courbes voisines, l'altitude est comprise entre leurs deux cotes." },
  { type: "qcm", kind: "Pente", q: "Au point A, sur le dessus du mont Albert, comment est le terrain ?", topo: { ...TA, pts: [{ l: "A", lat: 48.9316, lon: -66.18 }] }, choices: ["Presque plat, les courbes sont très espacées", "Très raide, les courbes sont serrées", "En creux, comme une cuvette"], ans: 0, dur: 20, why: "Le dessus du mont Albert, en Gaspésie, est un plateau. Les courbes s'y écartent, puis se resserrent sur les versants." },
  { type: "qcm", kind: "Cours d'eau", q: "Quand une rivière croise les courbes de niveau, elles dessinent des V. Vers où pointe le V ?", topo: TC, choices: ["Vers l'amont", "Vers l'aval", "Vers le nord", "Vers la mer"], ans: 0, dur: 20, why: "La pointe du V remonte la vallée, vers l'amont. Ici, le Grand Canyon, en Arizona." },
  { type: "clic", kind: "Lire une altitude", q: "Clique sur le point le plus haut de la carte.", topo: TA, lat: 48.9018, lon: -66.2031, tol: 0.24, max: 3, dur: 35, why: "Il faut lire les cotes des courbes épaisses. Le point le plus haut dépasse 1 100 m." }
];
const S2 = (key, scene, bb, c, wkm, cap, x) => ({ key, scene, bb, c, wkm, cap, bands: "TCI", ...x });
const S3R = S2("sat-3r-tci-1", "18/T/XS/2024/8/S2A_18TXS_20240824_0_L2A", [677789, 5128538, 697789, 5139788], [[-72.68769, 46.38828], [-72.42782, 46.38273], [-72.69195, 46.28712]], 20, "Sentinel-2, 24 août 2024. Couleurs naturelles");
const S3I = { ...S3R, key: "sat-3r-ir-1", bands: ["B08", "B04", "B03"], lo: [182, 164, 210], hi: [5568, 1872, 1734], cap: "Sentinel-2, 24 août 2024. Fausses couleurs, proche infrarouge" };
const SYU = S2("sat-yul-tci-1", "18/T/WR/2024/8/S2A_18TWR_20240807_0_L2A", [591055, 5030898, 609055, 5041023], [[-73.83417, 45.51679], [-73.60377, 45.51421], [-73.83605, 45.42567]], 18, "Sentinel-2, 7 août 2024. Couleurs naturelles");
const SJA = S2("sat-jasper-swir-1", "11/U/MU/2024/9/S2A_11UMU_20240910_1_L2A", [414210, 5842102, 444210, 5858977], [[-118.27465, 52.87365], [-117.82898, 52.8776], [-118.27023, 52.72199]], 30, "Sentinel-2, 10 septembre 2024. Fausses couleurs, infrarouge à ondes courtes", { bands: ["B12", "B8A", "B04"], lo: [368, 467, 217], hi: [3369, 4001, 3082] });
const SPI = S2("sat-pivot-tci-1", "37/R/DP/2024/3/S2A_37RDP_20240312_0_L2A", [432189, 3324393, 452189, 3335643], [[38.29586, 30.15024], [38.50353, 30.15119], [38.29658, 30.04873]], 20, "Sentinel-2, 12 mars 2024. Couleurs naturelles");
const SAL = S2("sat-aletsch-tci-1", "32/T/MS/2023/9/S2A_32TMS_20230926_0_L2A", [414833, 5139387, 440833, 5154012], [[7.88936, 46.53428], [8.22838, 46.53707], [7.89204, 46.40269]], 26, "Sentinel-2, 26 septembre 2023. Couleurs naturelles");
const SAS = { ...SAL, key: "sat-aletsch-swir-1", bands: ["B12", "B8A", "B04"], lo: [80, 455, 97], hi: [3790, 8567, 9820], cap: "Sentinel-2, 26 septembre 2023. Fausses couleurs, infrarouge à ondes courtes" };
const SBE = S2("sat-betsiboka-rgb-2", "38/L/PH/2024/7/S2A_38LPH_20240716_0_L2A", [631979, 8224828, 671979, 8247328], [[46.23255, -15.84947], [46.60601, -15.84702], [46.23379, -16.05283]], 40, "Sentinel-2, 16 juillet 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [83, 83, 83], hi: [2648, 2648, 2648], g: 0.85 });
const SMA = S2("sat-malaspina-rgb-2", "7/V/EG/2023/9/S2B_7VEG_20230924_0_L2A", [500030, 6628232, 555030, 6659170], [[-140.99946, 60.06967], [-140.01141, 60.06597], [-140.99947, 59.79186]], 55, "Sentinel-2, 24 septembre 2023. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [247, 247, 247], hi: [8227, 8227, 8227], g: 0.85 });
const SMO = S2("sat-moab-rgb-2", "12/S/XH/2024/6/S2A_12SXH_20240617_0_L2A", [612452, 4257114, 620452, 4261614], [[-109.71048, 38.49579], [-109.61877, 38.49474], [-109.7112, 38.45525]], 8, "Sentinel-2, 17 juin 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [521, 521, 521], hi: [4671, 4671, 4671], g: 0.85 });
const STB = S2("sat-sanjulian-rgb-2", "20/K/NG/2024/8/S2B_20KNG_20240819_0_L2A", [527963, 8136797, 567963, 8159297], [[-62.73778, -16.64862], [-62.3627, -16.64781], [-62.7375, -16.85202]], 40, "Sentinel-2, 19 août 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [125, 125, 125], hi: [3032, 3032, 3032], g: 0.85 });
const SRI = S2("sat-richat-rgb-2", "29/Q/KD/2024/1/S2A_29QKD_20240126_0_L2A", [220716, 2320435, 280716, 2354185], [[-11.69136, 21.26796], [-11.1135, 21.27621], [-11.68587, 20.96335]], 60, "Sentinel-2, 26 janvier 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [574, 574, 574], hi: [5274, 5274, 5274], g: 0.85 });
const SNI = S2("sat-nil-rgb-2", "36/R/VP/2024/2/S2B_36RVP_20240219_0_L2A", [420004, 2875646, 460004, 2898146], [[32.19931, 26.2006], [32.59966, 26.20227], [32.20069, 25.99745]], 40, "Sentinel-2, 19 février 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [97, 97, 97], hi: [5050, 5050, 5050], g: 0.85 });
const SPA = S2("sat-palm-rgb-2", "40/R/CN/2024/2/S2B_40RCN_20240222_0_L2A", [300422, 2771715, 320422, 2782965], [[55.02006, 25.14948], [55.2184, 25.15199], [55.0217, 25.04794]], 20, "Sentinel-2, 22 février 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [140, 140, 140], hi: [4290, 4290, 4290], g: 0.85 });
const SSO = S2("sat-sossusvlei-rgb-2", "33/J/WN/2024/5/S2B_33JWN_20240515_0_L2A", [525452, 7256452, 555452, 7273327], [[15.25153, -24.65412], [15.54799, -24.65333], [15.25183, -24.80652]], 30, "Sentinel-2, 15 mai 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [676, 676, 676], hi: [4429, 4429, 4429], g: 0.85 });
const SAR = S2("sat-aral-rgb-2", "40/T/FR/2024/8/S2B_40TFR_20240823_0_L2A", [609750, 4990250, 709750, 5046500], [[58.40635, 45.56338], [59.68668, 45.54043], [58.39388, 45.0572]], 100, "Sentinel-2, 23 août 2024. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [179, 179, 179], hi: [4670, 4670, 4670], g: 0.85 });
const SAL2 = S2("sat-aletsch-rgb-2", "32/T/MS/2023/9/S2A_32TMS_20230926_0_L2A", [414833, 5139387, 440833, 5154012], [[7.88937, 46.53428], [8.22839, 46.53707], [7.89204, 46.40269]], 26, "Sentinel-2, 26 septembre 2023. Couleurs naturelles", { bands: ["B04", "B03", "B02"], lo: [53, 53, 53], hi: [10772, 10772, 10772], g: 0.85 });
const Q5 = [
  { type: "qcm", kind: "Lire l'image", q: "Estuaire de la Betsiboka, à Madagascar. Pourquoi les rives et le fleuve, à droite, sont-ils orangés ?", sat: SBE, choices: ["Les sols rouges, déboisés, sont emportés par les pluies", "Des algues rouges envahissent l'estuaire", "Une mine de fer rejette ses déchets dans la rivière", "C'est le reflet du soleil couchant"], ans: 0, dur: 20, why: "Près d'un siècle de coupes a mis les sols rouges à nu. À chaque grosse pluie, ils glissent vers les rivières et remplissent l'estuaire de sédiments. À gauche, vers la mer, l'eau en porte moins et paraît vert foncé. (NASA Earth Observatory)" },
  { type: "qcm", kind: "Lire l'image", q: "Glacier Malaspina, en Alaska. Que sont ces bandes sombres plissées en zigzag ?", sat: SMA, choices: ["Des moraines tordues par les poussées brusques des glaciers qui l'alimentent", "Des crevasses remplies d'eau", "Des traces de motoneiges", "Des coulées de lave sous la glace"], ans: 0, dur: 20, why: "Malaspina est un glacier de piémont : la glace sort des montagnes et s'étale sur la plaine. Ses glaciers affluents avancent parfois par à-coups et plissent les moraines comme une pâte. (NASA Earth Observatory)" },
  { type: "qcm", kind: "Théorie", q: "Quelles bandes de Sentinel-2 forment une image en couleurs naturelles, dans l'ordre rouge, vert, bleu ?", sat: SBE, choices: ["B4, B3, B2", "B8, B4, B3", "B12, B8A, B4", "B2, B3, B4"], ans: 0, dur: 20, why: "B4 est le rouge, B3 le vert et B2 le bleu. On les affiche dans les canaux rouge, vert et bleu de l'écran, comme une photo. B8 est le proche infrarouge; B11 et B12 l'infrarouge à ondes courtes." },
  { type: "qcm", kind: "Lire l'image", q: "Près de Moab, en Utah. Pourquoi ces bassins sont-ils bleu vif ?", sat: SMO, choices: ["On teint l'eau pour qu'elle chauffe et s'évapore plus vite", "Des algues bleues y poussent", "Ce sont les piscines d'un complexe hôtelier", "Le cuivre dissous colore l'eau"], ans: 0, dur: 20, why: "Ce sont des bassins d'évaporation pour extraire la potasse, un engrais. Un colorant bleu fait absorber plus de chaleur, donc l'eau s'évapore plus vite et les cristaux se forment plus tôt. (NASA Earth Observatory)" },
  { type: "qcm", kind: "Lire l'image", q: "Tierras Bajas, en Bolivie. Pourquoi les champs forment-ils des étoiles ?", sat: STB, choices: ["Chaque étoile est une colonie planifiée : un village au centre, les champs en pointes autour", "Ce sont des pivots d'irrigation", "Le vent a couché la forêt en étoile", "Des incendies sont partis d'un même point"], ans: 0, dur: 20, why: "Ce projet de colonisation agricole découpe la forêt en communautés. Au centre, le village et ses services; autour, les parcelles en pointes. Les bandes sombres sont des rideaux de forêt laissés contre le vent. (NASA Earth Observatory)" },
  { type: "qcm", kind: "Fausses couleurs", q: "Trois-Rivières, composition B8, B4, B3. Pourquoi la végétation sort-elle en rouge vif ?", sat: S3I, choices: ["Les feuilles renvoient beaucoup le proche infrarouge, affiché en rouge", "La chlorophylle est rouge en infrarouge", "Les plantes sont plus chaudes que le reste", "Les feuilles absorbent tout le proche infrarouge"], ans: 0, dur: 20, why: "La structure interne des feuilles renvoie fortement le proche infrarouge (B8). Cette composition affiche B8 dans le rouge. L'eau, qui absorbe le proche infrarouge, sort très sombre." },
  { type: "clic", kind: "Clic sur l'image", q: "Glacier d'Aletsch, en Suisse. Clique sur la Place Concordia, où quatre glaciers se rejoignent.", sat: SAL2, lat: 46.502, lon: 8.0356, tol: 0.9, max: 5, dur: 30, why: "La Place Concordia (Konkordiaplatz) est au nord de la grande langue. La glace y fait environ 900 m d'épaisseur. Les lignes sombres qui partent de là sont des moraines médianes." },
  { type: "qcm", kind: "Lire l'image", q: "Sahara, en Mauritanie. Cette structure en anneaux mesure environ 40 km. Qu'est-ce que c'est ?", sat: SRI, choices: ["Un dôme de roches usé par l'érosion", "Un cratère de météorite", "Un ancien volcan", "Un lac asséché"], ans: 0, dur: 20, why: "La structure de Richat a longtemps passé pour un cratère, mais on n'y trouve aucune trace d'impact. Les couches de roche ont été soulevées en dôme, puis l'érosion a dégagé les couches dures en anneaux." },
  { type: "qcm", kind: "Lire l'image", q: "Vallée du Nil, en Égypte. Pourquoi la limite entre les champs verts et le désert est-elle si nette ?", sat: SNI, choices: ["Les champs s'arrêtent là où l'eau du Nil n'arrive plus", "Une loi interdit de cultiver plus loin", "Un mur protège les champs du sable", "Le sol du désert est empoisonné"], ans: 0, dur: 20, why: "Il ne pleut presque jamais ici. Chaque champ dépend de l'eau du Nil, amenée par des canaux. Là où l'eau s'arrête, le désert commence. Les cercles à droite sont des pivots qui pompent l'eau." },
  { type: "qcm", kind: "Théorie", q: "NDVI = (PIR − R) / (PIR + R). Quelle valeur donne une forêt dense en santé ?", choices: ["Environ 0,8", "Environ 0", "Environ −0,5", "Environ 8"], ans: 0, dur: 20, why: "Le NDVI va de −1 à 1. La végétation vigoureuse renvoie beaucoup de proche infrarouge et absorbe le rouge : environ 0,6 à 0,9. Le sol nu donne près de 0,1 à 0,2, et l'eau une valeur négative." },
  { type: "qcm", kind: "Lire l'image", q: "Dubaï. Comment ces îles en forme de palmier ont-elles été construites ?", sat: SPA, choices: ["Avec du sable dragué au fond du golfe", "Ce sont des récifs de corail naturels", "Ce sont des îles flottantes ancrées au fond", "Avec des déchets compactés"], ans: 0, dur: 20, why: "Palm Jumeirah est faite de sable pompé au fond du golfe Persique, puis protégée par un brise-lames en roches, le croissant qui l'entoure." },
  { type: "qcm", kind: "Fausses couleurs", q: "Glacier d'Aletsch, composition B12, B8A, B4. En couleurs naturelles, la neige et les nuages sont blancs. Si un nuage passait ici, comment le distinguer de la neige ?", sat: SAS, choices: ["La neige sort cyan, les nuages restent blancs", "La neige sort rouge, les nuages verts", "Les nuages disparaissent de l'image", "On ne peut pas les distinguer"], ans: 0, dur: 20, why: "La neige et la glace absorbent l'infrarouge à ondes courtes (B12), donc elles perdent le rouge et sortent cyan. Les nuages renvoient cet infrarouge et restent blancs. Il n'y en a aucun sur cette image." },
  { type: "qcm", kind: "Lire l'image", q: "Désert du Namib, en Namibie. Qu'est-ce que la cuvette pâle entre les dunes rouges ?", sat: SSO, choices: ["Le bout d'une rivière bloquée par les dunes, où l'argile se dépose", "Un lac salé alimenté par la mer", "Une route en terre", "Une coulée de lave refroidie"], ans: 0, dur: 20, why: "C'est Sossusvlei. La rivière Tsauchab ne coule que les années très pluvieuses. Les dunes l'empêchent d'atteindre la mer, et son eau laisse une cuvette d'argile pâle. Le sable est rouge à cause des oxydes de fer." },
  { type: "qcm", kind: "Fausses couleurs", q: "Vallée de Jasper après le feu de 2024, composition B12, B8A, B4. Pourquoi l'infrarouge à ondes courtes ?", sat: SJA, choices: ["Il sépare bien le sol brûlé de la forêt vivante", "Il mesure la température des flammes", "Il montre la hauteur des arbres", "Il voit sous la neige"], ans: 0, dur: 20, why: "Le brûlis renvoie beaucoup d'infrarouge à ondes courtes et peu de proche infrarouge : il sort rouge brun, la forêt vivante sort verte. Attention : Sentinel-2 n'a pas de bande thermique." },
  { type: "qcm", kind: "Lire l'image", q: "Ancienne mer d'Aral, entre le Kazakhstan et l'Ouzbékistan. Pourquoi ce grand fond beige est-il à sec ?", sat: SAR, choices: ["On a détourné ses fleuves pour irriguer le coton", "Un tremblement de terre l'a vidée", "L'eau s'est infiltrée dans le sol", "Un barrage retient l'eau en aval"], ans: 0, dur: 20, why: "Dès les années 1960, l'Amou-Daria et le Syr-Daria ont été détournés pour irriguer le coton. La mer a perdu la plus grande partie de son eau. Le fond beige était encore sous l'eau il y a 50 ans." },
  { type: "qcm", kind: "Théorie", q: "Une région est couverte de nuages depuis des semaines. Quel capteur peut quand même en faire une image ?", choices: ["Un radar à synthèse d'ouverture, comme Sentinel-1", "Sentinel-2, avec ses bandes infrarouges", "Une caméra thermique", "Aucun capteur satellite"], ans: 0, dur: 20, why: "Sentinel-2 est un capteur passif : il mesure la lumière du soleil renvoyée par le sol, que les nuages bloquent. Le radar est actif : il envoie ses propres micro-ondes, qui traversent les nuages, de jour comme de nuit." }
];
const WPP = "ONU, World Population Prospects 2019, année 2020", BM = "Banque mondiale, 2023";
const PY = (m, f) => ({ t: "pyr", m, f, src: WPP });
const PNE = PY([10.08, 8.34, 6.86, 5.54, 4.39, 3.43, 2.58, 1.87, 1.64, 1.38, 1.1, 1.03, 0.77, 0.6, 0.38, 0.2, 0.1], [9.7, 8.06, 6.64, 5.35, 4.23, 3.3, 2.65, 2.23, 1.82, 1.48, 1.22, 0.98, 0.75, 0.55, 0.41, 0.24, 0.13]);
const PJP = PY([1.94, 2.19, 2.26, 2.31, 2.43, 2.49, 2.75, 3.1, 3.41, 4.02, 3.45, 3.13, 2.95, 3.24, 3.41, 2.5, 3.24], [1.84, 2.08, 2.14, 2.19, 2.31, 2.37, 2.62, 2.96, 3.29, 3.89, 3.39, 3.1, 2.97, 3.39, 3.81, 3.08, 5.74]);
const PCA = PY([2.7, 2.68, 2.69, 2.7, 3.2, 3.68, 3.49, 3.5, 3.24, 3.15, 3.22, 3.66, 3.38, 2.78, 2.3, 1.51, 1.76], [2.58, 2.56, 2.57, 2.57, 3.06, 3.56, 3.47, 3.52, 3.28, 3.16, 3.2, 3.65, 3.41, 2.92, 2.45, 1.74, 2.65]);
const PQA = PY([2.4, 2.42, 2.18, 2.02, 6.57, 14.12, 13.92, 9.16, 6.84, 5.73, 4.32, 2.75, 1.5, 0.76, 0.31, 0.07, 0.07], [2.29, 2.28, 2.06, 1.66, 1.67, 2.54, 3.27, 3.02, 2.02, 1.45, 1.08, 0.67, 0.37, 0.21, 0.13, 0.06, 0.08]);
const PYC = ["Une population très jeune, qui grandit vite", "Une population vieillissante", "Une population stable, en forme de colonne", "Un pays qui attire des travailleurs migrants"];
const SAP = Object.values(SA).map((c) => [c.n, c.pop]).sort((a, b) => b[1] - a[1]);
const Q6 = [
  { type: "qcm", kind: "Climatogramme", q: "Quel climat montre ce climatogramme ?", ville: "Le Caire (Égypte)", choices: ["Désertique chaud", "Équatorial humide", "Méditerranéen", "Subarctique"], ans: 0, dur: 20, why: "Presque aucune pluie de l'année et des étés très chauds. C'est Le Caire, en Égypte." },
  { type: "qcm", kind: "Climatogramme", q: "Sur ce climatogramme, quelle saison est la plus sèche ?", ville: "Athènes (Grèce)", choices: ["L'été", "L'hiver", "Le printemps", "L'automne"], ans: 0, dur: 20, why: "Les barres de pluie s'effondrent de juin à août, quand la courbe de température est au plus haut. Un été chaud et sec, c'est la marque du climat méditerranéen. Ici, Athènes." },
  { type: "qcm", kind: "Climatogramme", q: "Combien de mois ont une température moyenne sous zéro ?", ville: "Kuujjuaq (Nunavik)", choices: ["6 mois", "5 mois", "7 mois", "4 mois"], ans: 0, dur: 30, why: "De novembre à avril, la courbe reste sous 0 °C. C'est Kuujjuaq, au Nunavik." },
  { type: "qcm", kind: "Climatogramme", q: "Quel est l'écart entre le mois le plus chaud et le mois le plus froid ?", ville: "Trois-Rivières (Québec)", choices: ["Environ 30 °C", "Environ 25 °C", "Environ 20 °C", "Environ 40 °C"], ans: 0, dur: 30, why: "Juillet est à 20,9 °C et janvier à −9,9 °C. L'écart est de 30,8 °C. C'est Trois-Rivières." },
  { type: "qcm", kind: "Pyramide des âges", q: "Que montre cette pyramide des âges ?", chart: PNE, choices: PYC, ans: 0, dur: 20, why: "La base est très large. La moitié de la population a moins de 15 ans. C'est le Niger." },
  { type: "qcm", kind: "Pyramide des âges", q: "Et celle-ci, que montre-t-elle ?", chart: PJP, choices: PYC, ans: 1, dur: 20, why: "Le haut est plus large que la base. Au Japon, environ 28 % de la population a 65 ans ou plus." },
  { type: "qcm", kind: "Pyramide des âges", q: "Au Qatar, pourquoi y a-t-il autant d'hommes de 25 à 39 ans ?", chart: PQA, choices: ["Des travailleurs migrants, surtout des hommes", "Il naît beaucoup plus de garçons", "Une guerre récente", "Une erreur de recensement"], ans: 0, dur: 20, why: "Le pays fait venir beaucoup de travailleurs étrangers, en majorité des hommes d'âge actif. La pyramide déborde d'un seul côté." },
  { type: "qcm", kind: "Pyramide mystère", q: "À quel pays appartient cette pyramide des âges ?", chart: PCA, choices: ["Canada", "Niger", "Japon", "Qatar"], ans: 0, dur: 20, why: "Une forme en colonne, avec un renflement autour de 55 à 64 ans, la génération du baby-boom. C'est le Canada." },
  { type: "qcm", kind: "Graphique raté", q: "Ce graphique exagère les écarts entre les pays. Pourquoi ?", chart: { t: "bar", items: SAP.slice(1, 5), y0: 25, title: "Population en 2023, en millions", src: BM }, choices: ["L'axe vertical ne commence pas à zéro", "Les barres sont trop larges", "Il manque une légende de couleurs", "Les pays sont mal classés"], ans: 0, dur: 30, why: "L'axe commence à 25 millions. La barre du Venezuela paraît minuscule, alors que sa population vaut plus de la moitié de celle de la Colombie." },
  { type: "qcm", kind: "Graphique raté", q: "Pourquoi ce diagramme circulaire est-il difficile à lire ?", chart: { t: "pie", items: SAP, title: "Population des pays d'Amérique du Sud en 2023", src: BM }, choices: ["Il y a trop de parts, des barres seraient plus claires", "Il manque l'échelle", "Les couleurs sont trop pâles", "Rien, il se lit très bien"], ans: 0, dur: 30, why: "L'œil compare mal des angles, surtout pour les petites parts. Avec douze pays, un diagramme à barres classées se lit beaucoup mieux." }
];
const QC = { type: "geoConicConformal", parallels: [46, 60], rotate: [68.5, 0], region: [-82, 44, -56, 53], name: "Projection conique conforme de Lambert, parallèles du Québec" };
const Q7 = [
  { type: "qcm", kind: "Satellites", q: "Combien de satellites faut-il au minimum pour calculer une position en trois dimensions ?", choices: ["4", "3", "2", "6"], ans: 0, dur: 20, why: "Trois satellites donnent la position. Le quatrième sert à corriger l'horloge du récepteur." },
  { type: "qcm", kind: "Coordonnées", q: "Dans la longitude −72,55°, que veut dire le signe moins ?", choices: ["À l'ouest du méridien de Greenwich", "À l'est du méridien de Greenwich", "Au sud de l'équateur", "Sous le niveau de la mer"], ans: 0, dur: 20, why: "Les longitudes ouest sont négatives et les latitudes sud aussi. Trois-Rivières est à 72,55° O, donc −72,55°." },
  { type: "num", kind: "Conversion", q: "Convertis 46° 30' N en degrés décimaux.", unit: "° N", ans: 46.5, tol: 0.01, dur: 45, why: "Un degré vaut 60 minutes. 30 minutes font donc 0,5 degré, et 46° 30' donnent 46,5°. Écrire 46,3° est l'erreur classique : les minutes ne sont pas des décimales." },
  { type: "clic", kind: "Clic sur la carte", q: "Place le point 0° de latitude, 0° de longitude.", lat: 0, lon: 0, proj: W("geoEqualEarth", { name: "Projection Equal Earth" }), grat: 30, tol: 300, max: 3375, dur: 30, why: "L'équateur croise le méridien de Greenwich dans le golfe de Guinée. Les géomaticiens surnomment ce point Null Island, parce que les coordonnées vides y aboutissent." },
  { type: "qcm", kind: "Précision", q: "À ciel ouvert, quelle est la précision habituelle du GPS d'un téléphone ?", choices: ["Environ 5 m", "Environ 1 m", "Environ 30 cm", "Environ 50 m"], ans: 0, dur: 20, why: "Un téléphone se situe à quelques mètres près. Un récepteur d'arpentage, avec corrections, descend à quelques centimètres." },
  { type: "num", kind: "Ordre de grandeur", q: "Un degré de latitude vaut environ combien de kilomètres ?", unit: "km", ans: 111, dur: 45, why: "Le tour de la Terre fait environ 40 000 km. Divisé par 360 degrés, on obtient environ 111 km par degré." },
  { type: "qcm", kind: "Précision", q: "Qu'est-ce qui nuit le plus à la réception du GPS ?", choices: ["Les édifices hauts et le couvert d'arbres", "Une pluie légère", "La nuit", "Les nuages épais"], ans: 0, dur: 20, why: "Les édifices et les arbres masquent une partie du ciel et font rebondir les signaux. La position dérive alors de plusieurs mètres." },
  { type: "qcm", kind: "Coordonnées", q: "Dans 46,34720° N, à quoi correspond la cinquième décimale ?", choices: ["Environ 1 m", "Environ 1 km", "Environ 100 m", "Environ 1 mm"], ans: 0, dur: 30, why: "Un degré vaut environ 111 km. Un cent-millième de degré vaut donc environ 1,1 m." },
  { type: "qcm", kind: "Système géodésique", q: "Dans quel système géodésique un récepteur GPS donne-t-il ses coordonnées ?", choices: ["WGS 84", "NAD 83", "NAD 27", "UTM"], ans: 0, dur: 20, why: "Le GPS travaille dans le système mondial WGS 84. UTM et Mercator sont des projections, pas des systèmes géodésiques." },
  { type: "clic", kind: "Clic sur la carte", q: "Un récepteur affiche 48,4° N, 71,1° O. Place ce point.", lat: 48.4, lon: -71.1, proj: QC, grat: 5, tol: 36, max: 450, dur: 35, why: "Entre 45° N et 50° N, plus près de 50. Entre 70° O et 75° O, tout près de 70. Le point tombe à Saguenay." }
];
const Q8 = [
  { type: "clic", kind: "Clic sur la carte", q: "Le village officiel du père Noël est à Rovaniemi, en Finlande. Où est-il ?", lat: 66.50, lon: 25.73, proj: { type: "geoAzimuthalEqualArea", rotate: [-18, -63], region: [-2, 54, 42, 72], name: "Projection azimutale équivalente de Lambert" }, tol: 72, max: 900, dur: 30, why: "Rovaniemi est en Laponie finlandaise, presque sur le cercle polaire arctique (66,56° N)." },
  { type: "qcm", kind: "Géographie postale", q: "Quel code postal Postes Canada réserve-t-il au père Noël ?", choices: ["H0H 0H0", "X0X 0X0", "N0R 7H5", "P0L 3N0"], ans: 0, dur: 20, why: "H0H 0H0 imite le « Ho ho ho ». Postes Canada répond chaque année aux lettres envoyées à cette adresse." },
  { type: "clic", kind: "Clic sur la carte", q: "Chaque année, la Nouvelle-Écosse offre un grand sapin de Noël à Boston, qui a aidé Halifax après l'explosion de 1917. Où est Halifax ?", lat: 44.65, lon: -63.57, proj: { type: "geoConicConformal", parallels: [43, 48], rotate: [65, 0], region: [-76, 40, -56, 50], name: "Projection conique conforme de Lambert" }, tol: 36, max: 450, dur: 30, why: "Halifax est sur la côte atlantique de la Nouvelle-Écosse. C'est la province qui offre le sapin, et il ne vient pas forcément d'Halifax : celui de 2025 a poussé dans le comté de Lunenburg." },
  { type: "qcm", kind: "Saisons", q: "Dans quel pays le 25 décembre tombe-t-il en plein été ?", choices: ["Australie", "Mexique", "Thaïlande", "Cuba"], ans: 0, dur: 20, why: "L'Australie est dans l'hémisphère Sud. En décembre, cet hémisphère est penché vers le Soleil : c'est l'été." },
  { type: "num", kind: "Solstice", q: "Au solstice de décembre, le Soleil est à la verticale du tropique du Capricorne. À quelle latitude ?", unit: "° S", ans: 23.4, dur: 45, why: "Le tropique du Capricorne est à 23,4° S, l'angle d'inclinaison de l'axe de la Terre. C'est la journée la plus courte de l'année chez nous." },
  { type: "clic", kind: "Clic sur la carte", q: "L'île Christmas a été nommée un 25 décembre, en 1643. Où est-elle ?", lat: -10.49, lon: 105.62, proj: { type: "geoAzimuthalEqualArea", rotate: [-105, 6], region: [86, -24, 124, 10], name: "Projection azimutale équivalente de Lambert" }, tol: 90, max: 1125, dur: 30, why: "L'île appartient à l'Australie, mais elle est dans l'océan Indien, à environ 350 km au sud de Java." },
  { type: "qcm", kind: "Traditions", q: "Quelle ville tient un des plus vieux marchés de Noël, le Striezelmarkt, depuis 1434 ?", choices: ["Dresde", "Nuremberg", "Strasbourg", "Vienne"], ans: 0, dur: 20, why: "Le Striezelmarkt de Dresde, en Allemagne, est un des plus anciens marchés de Noël connus." },
  { type: "qcm", kind: "Biogéographie", q: "Le renne du père Noël et le caribou du Nord québécois, c'est…", choices: ["La même espèce", "Deux espèces cousines", "Un cerf et un orignal", "Un animal imaginaire et un vrai"], ans: 0, dur: 20, why: "Renne et caribou désignent la même espèce, Rangifer tarandus. On dit renne en Eurasie et caribou en Amérique du Nord." },
  { type: "climat", kind: "Climatogramme mystère", q: "Ici, Noël est blanc à coup sûr. À quelle ville appartient ce climatogramme ?", ville: "Kuujjuaq (Nunavik)", dur: 30, why: "Décembre bien sous zéro, six mois de gel et un été court et frais. C'est le climat subarctique du Nunavik." },
  { type: "clic", kind: "Clic sur la carte", q: "Sur cette carte centrée sur Trois-Rivières, place le pôle Nord, point de départ du traîneau.", lat: 90, lon: 0, proj: W("geoAzimuthalEquidistant", { rotate: [72.55, -46.35], name: "Projection azimutale équidistante centrée sur Trois-Rivières" }), tol: 180, max: 2250, dur: 30, why: "Le pôle Nord est à environ 4 850 km, droit au nord. Sur cette projection, toutes les distances depuis Trois-Rivières sont justes." }
];
const Q9 = [
  { type: "clic", kind: "Clic sur la carte", q: "Où sont les îles Galápagos, qui ont inspiré à Darwin sa théorie de l'évolution ?", lat: -0.7, lon: -90.5, proj: { type: "geoAzimuthalEqualArea", rotate: [84, 2], region: [-100, -18, -66, 12], name: "Projection azimutale équivalente de Lambert" }, tol: 72, max: 900, dur: 30, why: "L'archipel est dans le Pacifique, à environ 1 000 km des côtes de l'Équateur. Ses pinsons ont nourri la réflexion de Darwin." },
  { type: "qcm", kind: "Végétation", q: "En remontant du sud du Québec vers le nord, dans quel ordre traverse-t-on ces types de végétation ?", choices: ["Forêt feuillue, forêt boréale fermée, taïga, toundra", "Forêt boréale fermée, forêt feuillue, toundra, taïga", "Taïga, forêt feuillue, toundra, forêt boréale fermée", "Forêt feuillue, taïga, forêt boréale fermée, toundra"], ans: 0, dur: 30, why: "La température baisse vers le nord. La forêt boréale, d'abord dense, s'ouvre et devient la taïga : ce sont deux parties de la même zone boréale. Au-delà de la limite des arbres, c'est la toundra." },
  { type: "num", kind: "Climat", q: "Quelle est la concentration moyenne de CO₂ mesurée à Mauna Loa (Hawaï) en 2024 ?", unit: "ppm", ans: 424.6, dur: 45, why: "La NOAA a mesuré 424,6 ppm en moyenne en 2024. Avant l'ère industrielle, on était autour de 280 ppm." },
  { type: "clic", kind: "Clic sur la carte", q: "Où est le lac Baïkal, en Sibérie, le lac le plus profond du monde ?", lat: 53.5, lon: 108.0, zone: BAIKAL, proj: { type: "geoAzimuthalEqualArea", rotate: [-100, -48], region: [66, 30, 136, 66], lakes: LACS_ASIE, name: "Projection azimutale équivalente de Lambert" }, tol: 80, max: 300, dur: 30, why: "Le Baïkal est en Sibérie, au nord de la Mongolie. Il dépasse 1 600 m de profondeur et abrite le phoque du Baïkal, une espèce d'eau douce." },
  { type: "qcm", kind: "Télédétection", q: "Que mesure l'indice NDVI calculé sur une image satellitaire ?", choices: ["La vigueur de la végétation", "La quantité d'eau dans les feuilles", "La température de surface", "La hauteur des arbres"], ans: 0, dur: 20, why: "Le NDVI compare le rouge et le proche infrarouge. Une végétation en santé absorbe le rouge et réfléchit fortement le proche infrarouge." },
  { type: "qcm", kind: "Biodiversité", q: "Selon l'IPBES (2019), quelle est la première cause de perte de biodiversité dans le monde ?", choices: ["Le changement d'utilisation des terres et des mers", "Les changements climatiques", "La pollution", "Les espèces envahissantes"], ans: 0, dur: 30, why: "L'agriculture, la déforestation et l'urbanisation détruisent les habitats. Viennent ensuite l'exploitation directe des espèces, le climat, la pollution et les espèces envahissantes." },
  { type: "climat", kind: "Climatogramme mystère", q: "Ce climatogramme est celui d'un désert chaud. À quelle ville appartient-il ?", ville: "Le Caire (Égypte)", dur: 30, why: "Presque aucune pluie de l'année et des étés très chauds. C'est le climat du Sahara." },
  { type: "qcm", kind: "Climat", q: "Sur 100 ans et à masse égale, lequel de ces gaz réchauffe le plus le climat ?", choices: ["Le protoxyde d'azote (N₂O)", "Le méthane (CH₄)", "Le dioxyde de carbone (CO₂)", "La vapeur d'eau (H₂O)"], ans: 0, dur: 20, why: "Le potentiel de réchauffement du N₂O est environ 270 fois celui du CO₂ sur 100 ans, contre moins de 30 pour le méthane. Il vient surtout des engrais azotés." },
  { type: "clic", kind: "Clic sur la carte", q: "Où est la Grande Barrière de corail, le plus grand récif du monde ?", lat: -18.3, lon: 147.7, zone: GRANDE_BARRIERE, proj: { type: "geoAzimuthalEqualArea", rotate: [-135, 25], region: [110, -44, 160, -8], name: "Projection azimutale équivalente de Lambert" }, tol: 150, max: 600, dur: 30, why: "Le récif longe la côte du Queensland, au nord-est de l'Australie, sur environ 2 300 km. Il subit des épisodes de blanchissement liés au réchauffement de l'eau." },
  { type: "qcm", kind: "Climat", q: "En montagne, de combien la température baisse-t-elle en moyenne quand on monte de 1 000 m ?", choices: ["Environ 6,5 °C", "Environ 3 °C", "Environ 10 °C", "Environ 1 °C"], ans: 0, dur: 20, why: "Le gradient thermique moyen de l'atmosphère est d'environ 6,5 °C par 1 000 m. C'est pourquoi l'étagement de la végétation en montagne rappelle le passage des biomes vers les pôles." }
];
const Q10 = [
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "036", choices: ["Australie", "Nouvelle-Zélande", "Indonésie", "Papouasie-Nouvelle-Guinée"], ans: 0, dur: 20, why: "C'est le seul pays qui occupe tout un continent, environ 7,7 millions de km². La Tasmanie est l'île au sud." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "152", choices: ["Chili", "Argentine", "Pérou", "Équateur"], ans: 0, dur: 20, why: "Environ 4 300 km du nord au sud, mais en moyenne moins de 200 km de large. Il longe les Andes, côté Pacifique." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "392", choices: ["Japon", "Philippines", "Corée du Sud", "Taïwan"], ans: 0, dur: 20, why: "Un archipel de plus de 14 000 îles. Les quatre grandes : Hokkaidō, Honshū, Kyūshū et Shikoku." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "352", choices: ["Islande", "Irlande", "Groenland", "Sri Lanka"], ans: 0, dur: 20, why: "L'île est posée sur la dorsale médio-atlantique. Elle s'élargit d'environ 2 cm par année." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "704", choices: ["Vietnam", "Laos", "Thaïlande", "Malaisie"], ans: 0, dur: 20, why: "Une forme de S d'environ 1 650 km du nord au sud. Au plus étroit, à peine 50 km séparent la mer de la frontière du Laos." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "450", choices: ["Madagascar", "Sri Lanka", "Cuba", "Taïwan"], ans: 0, dur: 20, why: "Quatrième plus grande île du monde, environ 587 000 km². Le canal du Mozambique la sépare de l'Afrique." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "496", choices: ["Mongolie", "Kazakhstan", "Chine", "Iran"], ans: 0, dur: 20, why: "Sans accès à la mer, entre la Russie et la Chine. Environ 2 habitants par km² : le pays le moins densément peuplé du monde." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "484", choices: ["Mexique", "Guatemala", "Colombie", "Pérou"], ans: 0, dur: 20, why: "La longue péninsule de Basse-Californie à l'ouest, celle du Yucatán à l'est." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "818", choices: ["Égypte", "Libye", "Soudan", "Arabie saoudite"], ans: 0, dur: 20, why: "Des frontières tracées à la règle, sauf la côte. Le triangle à l'est, c'est la péninsule du Sinaï." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "300", choices: ["Grèce", "Croatie", "Turquie", "Albanie"], ans: 0, dur: 20, why: "Environ 6 000 îles et îlots. La grande île au sud, c'est la Crète; la presqu'île presque détachée, le Péloponnèse; les trois doigts au nord-est, la Chalcidique." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "356", choices: ["Inde", "Pakistan", "Thaïlande", "Iran"], ans: 0, dur: 20, why: "Un grand triangle pointé vers le sud, entre la mer d'Arabie et le golfe du Bengale." },
  { type: "qcm", kind: "Silhouette", q: "Quel pays a cette forme ?", shape: "554", reach: 3, choices: ["Nouvelle-Zélande", "Japon", "Royaume-Uni", "Philippines"], ans: 0, dur: 20, why: "Deux grandes îles, l'île du Nord et l'île du Sud, à environ 2 000 km à l'est de l'Australie." }
];
const Q11 = [
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "191", choices: ["Croatie", "Slovénie", "Bosnie-Herzégovine", "Serbie"], ans: 0, dur: 25, why: "Une forme de croissant qui entoure la Bosnie-Herzégovine. Plus de 1 000 îles bordent la côte adriatique." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "454", choices: ["Malawi", "Zambie", "Mozambique", "Burundi"], ans: 0, dur: 25, why: "Long et étroit, collé au lac Malawi, qui couvre environ le cinquième du pays." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "418", choices: ["Laos", "Cambodge", "Myanmar", "Népal"], ans: 0, dur: 25, why: "Le seul pays d'Asie du Sud-Est sans accès à la mer. Le Mékong longe une grande partie de sa frontière ouest." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "417", choices: ["Kirghizistan", "Tadjikistan", "Ouzbékistan", "Turkménistan"], ans: 0, dur: 25, why: "Un pays de montagnes, couvert en majeure partie par le Tian Shan. Sa frontière découpe la vallée de Ferghana." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "516", choices: ["Namibie", "Botswana", "Angola", "Zambie"], ans: 0, dur: 25, why: "La longue bande à l'est, c'est la bande de Caprivi. L'Allemagne l'a obtenue en 1890 pour atteindre le Zambèze." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "204", choices: ["Bénin", "Togo", "Ghana", "Burkina Faso"], ans: 0, dur: 25, why: "Environ 120 km de côte seulement, puis le pays s'élargit vers le nord jusqu'au fleuve Niger." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "600", choices: ["Paraguay", "Uruguay", "Bolivie", "Équateur"], ans: 0, dur: 25, why: "Sans accès à la mer. Le fleuve Paraguay le coupe en deux : le Chaco sec à l'ouest, l'est humide où vit presque toute la population." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "524", choices: ["Népal", "Bhoutan", "Sri Lanka", "Afghanistan"], ans: 0, dur: 25, why: "Un rectangle d'environ 880 km le long de l'Himalaya. Il compte 8 des 14 sommets de plus de 8 000 m." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "270", choices: ["Gambie", "Sénégal", "Guinée-Bissau", "Sierra Leone"], ans: 0, dur: 25, why: "Le plus petit pays d'Afrique continentale : une bande d'au plus 50 km de large le long du fleuve Gambie, entourée par le Sénégal." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "031", choices: ["Azerbaïdjan", "Arménie", "Géorgie", "Turkménistan"], ans: 0, dur: 25, why: "Le morceau détaché au sud-ouest, c'est le Nakhitchevan. L'Arménie le sépare du reste du pays." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "348", choices: ["Hongrie", "Autriche", "Slovaquie", "Roumanie"], ans: 0, dur: 25, why: "Sans accès à la mer, au cœur du bassin des Carpates. Le Danube la traverse du nord au sud." },
  { type: "qcm", kind: "Silhouette, niveau difficile", q: "Quel pays a cette forme ?", shape: "512", reach: 10, choices: ["Oman", "Yémen", "Émirats arabes unis", "Arabie saoudite"], ans: 0, dur: 25, why: "Le petit morceau au nord, c'est la péninsule de Musandam, séparée par les Émirats arabes unis. Elle borde le détroit d'Ormuz." }
];
const QUIZZES = {
  bases: { title: "Les bases de la carte", desc: "Lieux, coordonnées, échelle, climatogrammes", questions: Q1 },
  projections: { title: "Projections", desc: "Reconnaître une projection et lire ses déformations", questions: Q2 },
  semio: { title: "Sémiologie graphique", desc: "Variables visuelles, palettes et cartes ratées", questions: Q3 },
  topo: { title: "Lire une carte topo", desc: "Courbes de niveau, pentes et formes du terrain", questions: Q4 },
  sat: { title: "Images satellitaires", desc: "Lire des images Sentinel-2 célèbres, du monde entier", questions: Q5 },
  graph: { title: "Graphiques mystères", desc: "Climatogrammes, pyramides des âges et graphiques ratés", questions: Q6 },
  gps: { title: "GPS et coordonnées", desc: "Satellites, précision, formats de coordonnées", questions: Q7 },
  noel: { title: "Spécial Noël", desc: "Père Noël, solstice et traditions, pour le party des Fêtes", questions: Q8 },
  enviro: { title: "Sciences de l'environnement", desc: "Biomes, biodiversité, climat et télédétection", questions: Q9 },
  formes: { title: "Formes de pays", desc: "Reconnaître un pays à sa silhouette", questions: Q10 },
  formes2: { title: "Formes de pays, niveau difficile", desc: "Des silhouettes moins connues, avec enclaves et bandes de terre", questions: Q11 }
};
// Quiz notés en classe : evalq.js (privé, hors du dépôt public) + un quiz d'essai fait de questions publiques.
const EVALZ = { essai: { title: "Quiz d'essai (non noté)", desc: "Pour tester le mode évaluation avec la classe", questions: [Q1[0], Q2[1], Q3[2], Q1[2], Q1[3], Q7[1], Q9[2], Q9[5]] }, ...EVALQ };
const assetsOf = (qs) => { const m = {}; for (const q of qs) { const a = q.topo || q.sat; if (a) m[a.key] = { kind: q.topo ? "topo" : "sat", ...a }; } return Object.values(m); };
const ASSETS = [...Object.values(QUIZZES), ...Object.values(EVALZ)].flatMap((z) => assetsOf(z.questions));
const ALPHA = "BCDFGHJKMNPQRSTVWXZ";
const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHA[b % ALPHA.length]).join("");
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Des choix qui portent déjà un numéro ou une lettre (« Palette 2 », « Au point A ») restent dans l'ordre :
// mélangés, la lettre du bouton contredirait celle du choix.
const etiquette = (c) => (/^(.+) (?:[A-F]|[1-9])$/.exec(c) || [])[1];
const melange = (a) => { const e = a.map(etiquette); return e[0] && e[0] === e[1] ? a.slice() : shuffle(a); };
function distKm(a, b, c, d) { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
const page = (body, type) => new Response(body, { headers: { "content-type": type + "; charset=utf-8", "cache-control": "no-cache" } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control":"no-store" } });

const nm = (x) => String(x || "").replace(/\s+/g, " ").trim().slice(0, 40);
// Entrée du prof : nom d'utilisateur et mot de passe (secrets HOST_USER et HOST_PIN), envoyés ensemble « nom:mot de passe ».
const pinOk = (env, pin) => { if (!env.HOST_PIN || !env.HOST_USER) return false; const s = String(pin || ""), i = s.indexOf(":"); return i > 0 && s.slice(0, i).trim().toLowerCase() === env.HOST_USER.trim().toLowerCase() && s.slice(i + 1).trim() === env.HOST_PIN.trim(); };
// À appeler partout où le mot de passe du prof est demandé : null s'il peut entrer, sinon la réponse de refus.
const refuse = (req, env, pin, remember) => refusal(req, env, pin, pinOk(env, pin), remember);
// Activités de la séance 1 (/atelier et /classe) : même limite d'essais que les autres entrées du prof.
// Le code d'invitation des étudiants est un secret du Worker, jamais du texte dans ce dépôt public.
async function seance1(activity, req, env, invite) {
  let cookie;
  const res = await activity(req, env, async (pin) => {
    const no = await refuse(req, env, pin, (c) => { cookie = c; }); if (!no) return null;
    const min = Math.ceil((await no.json()).wait / 60);
    return { status: no.status, error: min ? `Trop d’essais. Prochain essai possible dans ${min} minute${min > 1 ? "s" : ""}.` : "" };
  }, invite);
  if (!cookie) return res;
  const out = new Response(res.body, res); out.headers.append("set-cookie", cookie); return out;
}
// Banque modifiable des quiz notés : le prof modifie les questions dans le portail. Version gardée dans le Durable Object « QBANK »,
// jamais dans le dépôt public. Sans version modifiée, on prend evalq.js.
const bank = (env) => env.ROOM.get(env.ROOM.idFromName("QBANK"));
const bankAll = async (env) => (await (await bank(env).fetch("https://qbank/all")).json()) || {};
const evalAll = async env => {
  const Z={...EVALZ};
  for(const [k,v] of Object.entries(await bankAll(env))){
    Z[k]={...EVALZ[k],...v,title:v.title||EVALZ[k]?.title||k,desc:v.desc??EVALZ[k]?.desc??"",edited:!v.reset};
  }
  return Z;
};
const KEEP = ["proj", "grat", "tissot", "fig", "thema", "topo", "sat", "chart", "point", "ville", "shape", "reach", "minA", "lat", "lon", "zone", "tol", "max", "unit", "prefix"];
const cleanQ = (q) => {
  const s = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
  const o = { type: ["qcm", "clic", "num", "climat"].includes(q.type) ? q.type : "qcm", kind: s(q.kind, 40) || "Question", q: s(q.q, 500), dur: Math.min(300, Math.max(10, Number(q.dur) || 50)), why: s(q.why, 800) };
  for (const k of KEEP) if (q[k] !== undefined) o[k] = q[k];
  if (o.type === "qcm") { o.choices = (Array.isArray(q.choices) ? q.choices : []).map((c) => s(c, 200)).filter(Boolean).slice(0, 6); o.ans = Math.min(o.choices.length - 1, Math.max(0, Number(q.ans) || 0)); if (o.choices.length < 2) return null; }
  else if (o.type === "num") o.ans = Number(q.ans) || 0;
  return o.q ? o : null;
};
const fullQ = (q) => ({ ...q, data: q.thema ? SA : undefined, clim: q.ville ? { t: CLIMAT[q.ville].t, p: CLIMAT[q.ville].p } : undefined });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (["/mcp", "/authorize", "/register", "/token"].includes(u.pathname) || u.pathname.startsWith("/.well-known/oauth-"))
      return plugin(req, env, ctx, { assessments:privateTools(bank(env),()=>evalAll(env)), refuse, builtins: QUIZZES, climate: CLIMAT, assetsOf });
    if (u.pathname === "/") return page(PLAY, "text/html");
    if (u.pathname === "/host") return page(HOST, "text/html");
    if (u.pathname === "/atelier" || u.pathname.startsWith("/atelier/")) return seance1(atelierPage, req, env, env.INVITE_ATELIER);
    if (u.pathname === "/classe" || u.pathname.startsWith("/classe/")) return seance1(classPage, req, env, env.INVITE_CLASSE);
    if (u.pathname === "/corrige") return page(CORRIGE, "text/html");
    if (u.pathname === "/common.js") return page(COMMON, "text/javascript");
    if (u.pathname === "/renard.webp") return new Response(Uint8Array.from(atob(FOX.trim()), c=>c.charCodeAt(0)),{headers:{"Content-Type":"image/webp","Cache-Control":"public, max-age=86400"}});
    if (u.pathname === "/style.css") return page(STYLE, "text/css");
    if (u.pathname === "/build.js") return page(BUILD, "text/javascript");
    if (u.pathname === "/e") return page(EVAL, "text/html");
    if (u.pathname === "/resultats.js") return page(RESULTS, "text/javascript");
    if (u.pathname === "/evaluation") return page(EVALPROF, "text/html");
    if (u.pathname === "/api/eval/quizzes" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      let cookie;
      const no = await refuse(req, env, b.pin, (c) => { cookie = c; }); if (no) return no;
      const res = json(Object.entries(await evalAll(env)).map(([id, z]) => ({ id, ...details(id,z), desc: z.desc, edited: !!z.edited, orig: !!EVALZ[id], n: z.questions.length, assets: assetsOf(z.questions), kinds: z.questions.map((q) => q.kind) })));
      if (cookie) res.headers.set("set-cookie", cookie);
      return res;
    }
    if (u.pathname.startsWith("/api/bank/") && req.method === "POST") {
      const b = await req.json().catch(() => ({})), op = u.pathname.slice(10), quiz = String(b.quiz || "");
      const no = await refuse(req, env, b.pin); if (no) return no;
      if (!/^[a-z0-9]{1,20}$/.test(quiz) || Object.hasOwn(Object.prototype,quiz) || quiz === "essai") return json({ error: "quiz" }, 400);
      if (op === "get") { const Z = (await evalAll(env))[quiz]; return json({ ...details(quiz,Z), title: Z ? Z.title : "", edited: !!(Z && Z.edited), orig: !!EVALZ[quiz], questions: Z ? Z.questions.map(fullQ) : [] }); }
      if (op === "save" || op === "reset") {
        const reset=op==="reset";
        let v;
        if(!reset){
          const qs=(Array.isArray(b.questions)?b.questions:[]).slice(0,60).map(cleanQ).filter(Boolean);
          if(!qs.length)return json({error:"vide"},400);
          const prev=(await evalAll(env))[quiz], {minutes,poids,seance}=details(quiz,prev);
          v={title:String(b.title||"").trim().slice(0,120),questions:qs,desc:prev?.desc||"",
            minutes:b.minutes??minutes,poids:b.poids??poids,seance:b.seance??seance};
          if(!Number.isInteger(v.minutes)||v.minutes<1||v.minutes>60||!settings({weight:v.poids},[])||
            (v.seance!==null && (!Number.isInteger(v.seance)||v.seance<1||v.seance>14)))
            return json({error:"Réglages invalides"},400);
        }
        return bank(env).fetch("https://qbank/set",{method:"POST",body:JSON.stringify({
          quiz,v,reset,revision:b.revision,auteur:"Portail",motif:reset?"Retour à l’original":"Modification dans le portail"
        })});
      }
      return json({ error: "op" }, 400);
    }
    if (u.pathname === "/api/eval/new" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const no = await refuse(req, env, b.pin); if (no) return no;
      const ZZ = (await evalAll(env))[b.quiz];
      if (!ZZ?.questions) return json({ error: "quiz" }, 400);
      if(b.revision!=null && b.revision!==details(b.quiz,ZZ).revision)return json({error:"Version périmée"},409);
      const allow = Array.isArray(b.allow) ? [...new Set(b.allow.map((x) => String(x).toUpperCase().replace(/[\s-]/g, "")).filter((x) => /^[A-Z0-9]{6,14}$/.test(x)))].slice(0, 300) : [];
      const config = settings({weight:ZZ.poids,...b},allow);
      if (!config || (b.allow != null && (!Array.isArray(b.allow) || b.allow.length !== allow.length)))
        return json({error:"Réglages invalides"},400);
      const mins = Math.min(60, Math.max(1, Number(b.mins) || ZZ.minutes || 10));
      for (let k = 0; k < 6; k++) {
        const code = rid(4), key = rid(16);
        const r = await env.ROOM.get(env.ROOM.idFromName("E-" + code)).fetch("https://ev/init", { method: "POST", body: JSON.stringify({ code, key, quiz: b.quiz, mins, allow, title: ZZ.title, qs: ZZ.questions, ...config }) });
        if (r.ok) {
          // Le dernier quiz ouvert par le prof devient le quiz courant : l'étudiant n'a pas de code à taper.
          await env.ROOM.get(env.ROOM.idFromName("E-CUR")).fetch("https://evcur/set", { method: "POST", body: JSON.stringify({ code }) });
          return json({ code, key });
        }
      }
      return json({ error: "busy" }, 503);
    }
    if (u.pathname.startsWith("/api/eval/") && req.method === "POST") {
      const op = u.pathname.slice(10), b = await req.json().catch(() => ({}));
      if (!["state","start","more","close","unlock","export","wipe","join","answer","poll","submit","extra","revise","recover"].includes(op))
        return json({error:"op"},400);
      if (op==="recover") { const no = await refuse(req, env, b.pin); if (no) return no; }
      let code = String(b.code || "").toUpperCase(), auto = false;
      if (!code && op === "join") {
        const c = await (await env.ROOM.get(env.ROOM.idFromName("E-CUR")).fetch("https://evcur/get")).json();
        if (!c.code) return json({ error: "aucun" }, 404);
        code = b.code = c.code; auto = true;
      }
      if (!/^[A-Z]{4}$/.test(code) || !/^[a-z]+$/.test(op)) return json({ error: "code" }, 400);
      const r = await env.ROOM.get(env.ROOM.idFromName("E-" + code)).fetch("https://ev/" + op, { method: "POST", body: JSON.stringify(b) });
      if (!auto || !r.ok) return r;
      return json({ ...(await r.json()), code });
    }
    if (u.pathname.startsWith("/a/")) {
      const key = u.pathname.slice(3);
      if (!ASSETS.some((a) => a.key === key)) return json({ error: "inconnu" }, 404);
      const stub = env.ROOM.get(env.ROOM.idFromName("ASSETS"));
      if (req.method !== "PUT") return stub.fetch("https://do/asset?key=" + key);
      const no = await refuse(req, env, req.headers.get("x-pin")); if (no) return no;
      const body = await req.arrayBuffer();
      if (body.byteLength > 900000) return json({ error: "taille" }, 413);
      return stub.fetch("https://do/asset?key=" + key, { method: "PUT", body, headers: { "content-type": req.headers.get("content-type") || "application/octet-stream" } });
    }
    if (u.pathname === "/api/quizzes") return json([...Object.entries(QUIZZES).map(([id, z]) => ({ id, title: z.title, desc: z.desc, n: z.questions.length, assets: assetsOf(z.questions) })), ...await live(env,"catalog")]);
    if (u.pathname === "/api/corrige" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const no = await refuse(req, env, b.pin); if (no) return no;
      const list = (Z, ev) => Object.entries(Z).map(([id, z]) => ({ id: ev ? "note-" + id : id, eval: ev, title: z.title, desc: z.desc, assets: assetsOf(z.questions), questions: z.questions.map(fullQ) }));
      const EA = await evalAll(env); delete EA.essai;
      return json([...list(QUIZZES, false), ...list(Object.fromEntries((await live(env,"solutions")).map(z => [z.id,z])), false), ...list(EA, true)]);
    }
    if (u.pathname === "/api/new" && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      const no = await refuse(req, env, b.pin); if (no) return no;
      if (typeof b.quiz !== "string") return json({error:"quiz"},400);
      const snapshot = /^live-[a-f0-9]{32}$/.test(b.quiz) ? await live(env,"published",{id:b.quiz}) : null;
      if (!snapshot && !Object.hasOwn(QUIZZES, b.quiz)) return json({error:"quiz"},404);
      for (let k = 0; k < 6; k++) {
        const code = rid(4), key = rid(16);
        const r = await env.ROOM.get(env.ROOM.idFromName(code)).fetch("https://room/init", { method: "POST", body: JSON.stringify({ code, key, quiz: b.quiz, snapshot }) });
        if (r.ok) return json({ code, key });
      }
      return json({ error: "busy" }, 503);
    }
    if (u.pathname === "/ws") {
      const code = (u.searchParams.get("code") || "").toUpperCase();
      if (!/^[A-Z]{4}$/.test(code)) return json({ error: "code" }, 400);
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(req);
    }
    return new Response("Introuvable", { status: 404 });
  }
};

// Vie d'une salle, et délai accordé aux réponses déjà en route à la fin du chrono.
const VIE = 8 * 3600 * 1000, GRACE = 1500;

export class Room extends DurableObject {
  async load() { if (this.S === undefined) this.S = (await this.ctx.storage.get("S")) || null; return this.S; }
  // Une seule alarme par objet : la fin de la question en cours, sinon l'effacement de la salle.
  async save() {
    const S = this.S; S.expires ||= Date.now() + VIE;
    await Promise.all([this.ctx.storage.put("S", S), this.ctx.storage.setAlarm(S.phase === "question" ? Math.min(S.ends + GRACE, S.expires) : S.expires)]);
  }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.hostname === "atelier" && u.pathname === "/op") return atelierStore(this.ctx.storage, await req.json());
    if (u.hostname === "classe" && u.pathname === "/op") return classStore(this.ctx.storage, await req.json());
    if (u.pathname === "/asset") {
      const k = "a:" + u.searchParams.get("key");
      if (req.method === "PUT") { await this.ctx.storage.put(k, { t: req.headers.get("content-type"), b: await req.arrayBuffer() }); return json({ ok: true }); }
      const v = await this.ctx.storage.get(k);
      return v ? new Response(v.b, { headers: { "content-type": v.t, "cache-control": "public, max-age=604800" } }) : json({ error: "absent" }, 404);
    }
    if (u.hostname === "live") return handleLive(this.ctx.storage, u.pathname.slice(1), await req.json());
    if (u.hostname === "acces") return json(await handleAccess(this.ctx.storage, await req.json(), () => rid(24)));
    if (u.hostname === "qbank")
      return handleBank(this.ctx.storage,u.pathname,req.method==="POST" ? await req.json() : {},EVALZ);
    if (u.hostname === "evcur") {
      if (u.pathname === "/set") { await this.ctx.storage.put("cur", (await req.json()).code); return json({ ok: true }); }
      return json({ code: (await this.ctx.storage.get("cur")) || null });
    }
    if (u.hostname === "ev") return this.evOp(u.pathname.slice(1), await req.json().catch(() => ({})));
    const S = await this.load();
    if (u.pathname === "/init") {
      if (S) return json({ error: "exists" }, 409);
      const b = await req.json();
      this.S = { code: b.code, key: b.key, phase: "lobby", quiz: b.quiz, snapshot: b.snapshot, qi: -1, players: {}, opts: null, t0: 0, ends: 0 };
      await this.save();
      return json({ ok: true });
    }
    if (!S) return json({ error: "inconnu" }, 404);
    if (req.headers.get("Upgrade") !== "websocket") return json({ error: "ws" }, 426);
    const host = u.searchParams.get("role") === "host";
    if (host && u.searchParams.get("key") !== S.key) return json({ error: "cle" }, 403);
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({ role: host ? "host" : "player", pid: null });
    if (host) pair[1].send(JSON.stringify(this.view()));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  // ---------- Mode évaluation (quiz notés) ----------
  // Prénom, nom et code permanent UQTR (choix de Thierry). Le prof télécharge les résultats, puis efface tout.
  async evOp(op, b) {
    const store=this.ctx.storage;
    if (this.E === undefined) {
      const loaded=await store.get("E");
      if(loaded){
        const st=loaded.st || {};
        for (const [key,value] of await store.list({prefix:"copy:"})) st[key.slice(5)]=value;
        loaded.st=st;
        if (!loaded.qs) loaded.qs=await store.get("questions");
      }
      this.E=loaded || null;
    }
    const E=this.E, now=Date.now();
    const dirty=new Set();
    let meta=false;
    const out=async (o,status=200)=>{
      // Les écritures successives sans attente intermédiaire forment une seule transaction.
      const writes=[];
      if(meta){
        const {st,qs,...rest}=E;
        writes.push(store.put("E",{...rest,split:true}));
        if(!E.split) {
          if(qs) writes.push(store.put("questions",qs));
          Object.keys(st).forEach(id=>dirty.add(id));
        }
      }
      for(const id of dirty) writes.push(store.put("copy:"+id,E.st[id]));
      await Promise.all(writes);
      return json(o,status);
    };
    if (op === "init") {
      if (E) return json({ error: "exists" }, 409);
      this.E = { code: b.code, key: b.key, quiz: b.quiz, title: b.title, split:true, weight:b.weight, extra:b.extra, qs: b.qs, mins: b.mins, allow: b.allow || [], phase: "lobby", t0: 0, ends: 0, created: now, st: {} };
      const {qs,st,...data}=this.E;
      await Promise.all([store.put("E",data),store.put("questions",qs),store.setAlarm(now+86400000)]);
      return json({ ok: true });
    }
    if (!E) return json({ error: "inconnu" }, 404);
    const Z = E.qs ? { title: E.title, questions: E.qs } : EVALZ[E.quiz], QS = Z.questions;
    const host=["state","start","more","close","unlock","export","wipe","extra","revise"].includes(op);
    if(op==="recover")return json({code:E.code,key:E.key});
    if(host && (!E.key || b.key!==E.key)) return json({error:"cle"},403);
    if(E.phase==="open"){
      for(const [id,s] of Object.entries(E.st)){
        const limit=deadline(E,id);
        if(!s.done && now>limit+5000){finish(s,limit,false);dirty.add(id)}
      }
      if(now>Math.max(E.ends,...Object.keys(E.extra||{}).map(id=>deadline(E,id)))+5000){
        E.phase="closed";meta=true;
      }
    }
    if(host){
      if(op==="start" && E.phase==="lobby"){
        E.phase="open"; E.t0=now; E.ends=now+E.mins*60000; meta=true;
      }else if(op==="more" && E.phase==="open" && now<=E.ends){
        E.ends+=60000;meta=true;
      }else if(op==="extra"){
        if(E.phase!=="lobby" || !E.st[b.sid] || !extras.includes(b.percent)) return out({error:"temps"},409);
        (E.extra??={})[b.sid]=b.percent;meta=true;
      }else if(op==="close" && E.phase!=="closed"){
        E.phase="closed";meta=true;
        for(const [id,s] of Object.entries(E.st)) if(!s.done){finish(s,Math.min(now,deadline(E,id)||now),false);dirty.add(id)}
      }else if(op==="unlock" && E.st[b.sid] && !E.st[b.sid].done){
        E.st[b.sid].tok=null;dirty.add(b.sid);
      }else if(op==="wipe"){
        await store.deleteAlarm();await store.deleteAll();this.E=null;return json({ok:true});
      }else if(op==="revise"){
        if(E.phase!=="closed" || b.version!==(E.history?.length||0)) return out({error:"version"},409);
        if(!validRules(b.rules,QS) || !String(b.reason||"").trim() || (E.history?.length||0)>=50)
          return out({error:"barème"},400);
        E.rules=b.rules;(E.history??=[]).push({at:now,reason:String(b.reason).trim().slice(0,240),rules:b.rules});meta=true;
      }
      const head={code:E.code,quiz:E.quiz,title:Z.title,n:QS.length,mins:E.mins,phase:E.phase,ends:E.ends,now,
        weight:E.weight??2.5,allow:E.allow.length,created:E.created,version:E.history?.length||0};
      if(op==="export"||op==="revise") return out(report(E,QS,head,this.grade.bind(this)));
      const list=Object.entries(E.st).map(([sid,s])=>({sid,first:s.first||"",last:s.last||"",nans:Object.keys(s.ans).length,
        done:s.done,confirmed:!!s.confirmed,locked:!!s.tok,seen:s.seen,extra:E.extra?.[sid]||0,ends:deadline(E,sid)}));
      return out({...head,list,missing:E.allow.filter(x=>!E.st[x])});
    }
    // Côté étudiant
    const sid = String(b.sid || "").toUpperCase().replace(/[\s-]/g, "");
    if (!/^[A-Z0-9]{6,14}$/.test(sid)) return out({ error: "Écris ton code permanent : 4 lettres et 8 chiffres, par exemple ABCD12345678." }, 400);
    let s = E.st[sid];
    if (op === "join") {
      if (E.allow.length && !E.allow.includes(sid)) return out({ error: "Ce code permanent n'est pas sur la liste du prof. Vérifie-le." }, 403);
      const first = nm(b.first), last = nm(b.last);
      if (!s && (!first || !last)) return out({ error: "Écris ton prénom et ton nom." }, 400);
      if (!s) {
        if(E.phase==="closed" || (E.phase==="open" && now>deadline(E,sid))) return out({error:"Quiz terminé."},409);
        if (Object.keys(E.st).length >= 300) return out({ error: "Le quiz est plein." }, 403);
        const order = shuffle(QS.map((q, i) => i)), opts = {};
        QS.forEach((q, i) => { if (q.type === "qcm") opts[i] = shuffle(q.choices); else if (q.type === "climat") opts[i] = shuffle([q.ville, ...shuffle(Object.keys(CLIMAT).filter((v) => v !== q.ville)).slice(0, 3)]); });
        s = E.st[sid] = { tok: null, first, last, order, opts, ans: {}, done: false, at: null, seen: now };
      }
      if (!s.done && s.tok && s.tok === b.tok && first && last) { s.first = first; s.last = last; }
      if (s.tok && s.tok !== b.tok) return out({ error: "Ce code est déjà utilisé sur un autre appareil. Lève la main pour que le prof le débloque." }, 409);
      // Le jeton proposé par la page permet de revenir si la réponse d'entrée s'est perdue en route.
      if (!s.tok) s.tok = /^[a-f0-9]{32}$/.test(b.tok) ? b.tok : rid(12);
      dirty.add(sid);
    } else if (!s || !s.tok || s.tok !== b.tok) return out({ error: "relog" }, 401);
    if (now-s.seen>=10000 || op!=="poll"){s.seen=now;dirty.add(sid)}
    const ends=deadline(E,sid);
    const open = E.phase === "open" && !s.done;
    if (op === "answer" && open && now <= ends + 5000) {
      const i = s.order[Number(b.qi)];
      if (i !== undefined && Number.isInteger(b.qi)) {
        if (b.seq !== undefined) {
          if (!Number.isSafeInteger(b.seq) || b.seq < 1) return out({error:"séquence"},400);
          if (b.seq <= (s.seq?.[i] || 0)) return out({stale:true},409);
          (s.seq??={})[i]=b.seq;
        }
        if (b.v === null) delete s.ans[i];
        else { const g = this.grade(QS[i], b.v, 0, s.opts[i]); if(!g)return out({error:"réponse"},400); s.ans[i] = { v: g.v, p: g.p, d: g.d }; }
      }
    } else if (op === "submit" && open) {
      // Une seule écriture pour toute la copie, même si une sauvegarde arrive après.
      // Les anciennes pages omettent answers et gardent les réponses déjà reçues.
      if (b.answers !== undefined) {
        if (!Array.isArray(b.answers) || b.answers.length !== QS.length) return out({error:"copie"},400);
        const final = {};
        for (const [qi,v] of b.answers.entries()) {
          if (v === null) continue;
          const i = s.order[qi], q = QS[i];
          if ((q.type === "num" && typeof v !== "number") ||
              (q.type === "clic" && (!Number.isFinite(v?.lat) || !Number.isFinite(v?.lon)))) return out({error:"réponse",qi},400);
          const g = this.grade(q,v,0,s.opts[i]);
          if (!g) return out({error:"réponse",qi},400);
          final[i] = {v:g.v,p:g.p,d:g.d};
        }
        s.ans = final;
        s.confirmed = true;
      }
      finish(s,now,true);
    }
    const r = { tok: s.tok, phase: E.phase, done: s.done, title: Z.title, n: QS.length, ends, now, nans: Object.keys(s.ans).length };
    if(s.done)Object.assign(r,{confirmed:!!s.confirmed,receipt:s.receipt,at:s.at});
    if (open && (op === "join" || b.full)) {
      r.qs = s.order.map((i) => { const q = QS[i], o = { type: q.type, kind: q.kind, q: q.q, proj: q.proj, grat: q.grat, tissot: q.tissot, fig: q.fig, thema: q.thema, topo: q.topo, sat: q.sat, chart: q.chart, point: q.point, shape: q.shape, reach: q.reach, minA: q.minA, unit: q.unit, prefix: q.prefix, opts: s.opts[i] || null };
        if (q.thema) o.data = SA; if (q.ville) o.clim = { t: CLIMAT[q.ville].t, p: CLIMAT[q.ville].p }; return o; });
      r.seq=s.order.map(i=>s.seq?.[i]||0);
      r.ans = s.order.map((i) => (s.ans[i] ? s.ans[i].v : null));
    }
    return out(r);
  }
  async alarm() {
    // Le serveur ferme la question lui-même : la partie avance même si l'onglet du prof est caché ou fermé.
    const S = await this.load();
    if (S?.expires > Date.now()) {
      const over = S.phase === "question" && Date.now() >= S.ends + GRACE;
      if (over) this.reveal();
      await this.save(); if (over) this.cast();
      return;
    }
    for (const ws of this.ctx.getWebSockets()) try { ws.close(1000, "fin"); } catch (e) { } await this.ctx.storage.deleteAll(); this.S = null; this.E = null;
  }
  online() { const s = new Set(); for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.pid) s.add(a.pid); } return s; }
  QS() { return (this.S.snapshot || QUIZZES[this.S.quiz || "bases"]).questions; }
  pubQ() {
    const q = this.QS()[this.S.qi]; if (!q) return null;
    const o = { type: q.type, kind: q.kind, q: q.q, proj: q.proj, grat: q.grat, tissot: q.tissot, fig: q.fig, thema: q.thema, topo: q.topo, sat: q.sat, chart: q.chart, point: q.point, shape: q.shape, reach: q.reach, minA: q.minA, unit: q.unit, prefix: q.prefix, dur: q.dur, opts: this.S.opts };
    if (q.thema) o.data = SA;
    if (q.ville) o.clim = { t: CLIMAT[q.ville].t, p: CLIMAT[q.ville].p };
    return o;
  }
  view() {
    const S = this.S, on = this.online(), show = S.phase !== "question" && S.phase !== "lobby", q = this.QS()[S.qi];
    const players = Object.entries(S.players).map(([pid, p]) => ({ pid, name: p.name, color: p.color, score: p.score, answered: p.answered, on: on.has(pid), last: show ? p.last : null }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    const m = { t: "state", code: S.code, phase: S.phase, qi: S.qi, n: this.QS().length, title: (S.snapshot || QUIZZES[S.quiz || "bases"]).title, quiz: S.quiz || "bases", players, q: S.phase === "lobby" ? null : this.pubQ(), ends: S.ends, now: Date.now() };
    if (show && q) m.sol = { lat: q.lat, lon: q.lon, zone: q.zone, label: q.type === "qcm" ? q.choices[q.ans] : q.ville, ans: q.ans, why: q.why, src: q.ville ? CLIMAT[q.ville].src : q.chart ? q.chart.src : null };
    if (S.phase === "final") m.summary = S.summary || [];
    return m;
  }
  cast() { const m = JSON.stringify(this.view()); for (const ws of this.ctx.getWebSockets()) try { ws.send(m); } catch (e) { } }
  startQ(i) {
    const S = this.S, q = this.QS()[i];
    S.qi = i; S.phase = "question"; S.t0 = Date.now(); S.ends = S.t0 + q.dur * 1000;
    S.opts = q.type === "qcm" ? melange(q.choices) : q.type === "climat" ? shuffle([q.ville, ...shuffle(Object.keys(CLIMAT).filter((v) => v !== q.ville)).slice(0, 3)]) : null;
    for (const p of Object.values(S.players)) { p.answered = false; p.last = null; }
  }
  reveal() {
    const S = this.S;
    if (S.phase !== "question") return;
    S.phase = "reveal";
    const players = Object.values(S.players), answers = players.filter(p=>p.last);
    for (const p of answers) p.score += p.last.pts;
    const q = this.QS()[S.qi];
    (S.summary ||= []).push({
      number:S.qi+1, kind:q.kind, question:q.q, why:q.why,
      total:players.length, answered:answers.length,
      perfect:answers.filter(p=>p.last.p===1).length,
      earned:answers.reduce((sum,p)=>sum+p.last.base,0)
    });
  }
  grade(q, v, sec, opts = this.S && this.S.opts) {
    let p = 0, d = null, val = null;
    if (q.type === "clic") {
      const lat = Number(v && v.lat), lon = Number(v && v.lon);
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 360) return null;
      d = q.zone ? distZone(lat, lon, q.zone) : distKm(lat, lon, q.lat, q.lon); p = d <= q.tol ? 1 : Math.max(0, 1 - (d - q.tol) / (q.max - q.tol)); val = { lat, lon };
    } else if (q.type === "num") {
      const x = Number(v); if (!isFinite(x)) return null; p = Math.abs(x - q.ans) <= (q.tol ?? Math.abs(q.ans) * 0.02) ? 1 : 0; val = x;
    } else {
      val = String(v).slice(0, 200); if (!opts || !opts.includes(val)) return null;
      p = val === (q.type === "qcm" ? q.choices[q.ans] : q.ville) ? 1 : 0;
    }
    const base = Math.round(1000 * p), bonus = p > 0 ? Math.round(500 * p * Math.max(0, 1 - sec / q.dur)) : 0;
    return { v: val, p, d, base, bonus, sec, pts: base + bonus };
  }
  async webSocketMessage(ws, raw) {
    const S = await this.load(); if (!S) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment() || {};
    if (m.t === "ping") { try { ws.send(JSON.stringify(this.view())); } catch (e) { } return; }
    if (a.role === "host") {
      if (m.t === "start" && S.phase === "lobby" && Object.keys(S.players).length) this.startQ(0);
      else if (m.t === "reveal") this.reveal();
      else if (m.t === "scores" && S.phase === "reveal") S.phase = "scores";
      else if (m.t === "next" && (S.phase === "scores" || S.phase === "reveal")) { if (S.qi + 1 < this.QS().length) this.startQ(S.qi + 1); else S.phase = "final"; }
      else if (m.t === "kick" && S.phase === "lobby") {
        delete S.players[m.pid];
        for (const w of this.ctx.getWebSockets()) { const b = w.deserializeAttachment(); if (b && b.pid === m.pid) try { w.send(JSON.stringify({ t: "kicked" })); w.close(1000, "retiré"); } catch (e) { } }
      }
      else if (m.t === "again" && S.phase === "final") { S.phase = "lobby"; S.qi = -1; S.summary = []; for (const p of Object.values(S.players)) { p.score = 0; p.last = null; p.answered = false; } }
      else return;
    } else {
      if (m.t === "join") {
        // Le pid est public (tout le monde le reçoit) ; seule la clé privée « tok » permet de reprendre une équipe.
        const mine = Object.hasOwn(S.players, m.pid) && S.players[m.pid];
        let pid = mine && mine.tok && mine.tok === m.tok ? m.pid : null;
        if (!pid) {
          const name = String(m.name || "").replace(/\s+/g, " ").trim().slice(0, 18);
          if (!name) return ws.send(JSON.stringify({ t: "error", msg: "Écris un nom d'équipe." }));
          if (Object.keys(S.players).length >= 40) return ws.send(JSON.stringify({ t: "error", msg: "La partie est pleine." }));
          if (Object.values(S.players).some((p) => p.name.toLowerCase() === name.toLowerCase())) return ws.send(JSON.stringify({ t: "error", msg: "Ce nom est déjà pris." }));
          pid = rid(10); S.players[pid] = { tok: rid(16), name, color: Object.keys(S.players).length % 12, score: 0, answered: false, last: null };
        }
        ws.serializeAttachment({ role: "player", pid });
        ws.send(JSON.stringify({ t: "you", pid, tok: S.players[pid].tok }));
      } else if (m.t === "answer" && a.pid && S.players[a.pid] && S.phase === "question") {
        const p = S.players[a.pid], now = Date.now();
        if (p.answered || now > S.ends + GRACE) return;
        const g = this.grade(this.QS()[S.qi], m.v, (now - S.t0) / 1000); if (!g) return;
        p.last = g; p.answered = true;
        const on = this.online();
        if ([...on].every((id) => !S.players[id] || S.players[id].answered)) this.reveal();
      } else return;
    }
    await this.save(); this.cast();
  }
  async webSocketClose(ws) { if (await this.load()) this.cast(); }
  async webSocketError(ws) { if (await this.load()) this.cast(); }
}
