import carina from '../../assets/carina-gallery.webp';
import pluto from '../../assets/pluto.jpg';
import coast from '../../assets/arcachon.jpg';
import atlas from '../../assets/scenes/atlas.svg?no-inline';
import cooling from '../../assets/scenes/cooling.svg?no-inline';
import dart from '../../assets/scenes/dart.svg?no-inline';
import desert from '../../assets/scenes/namib.svg?no-inline';
import refuge from '../../assets/scenes/refuge.svg?no-inline';

import aquagenesis from '../../assets/scenes/aquagenesis-future.webp';
import terrapulse from '../../assets/scenes/terrapulse-future.webp';
import oceanguard from '../../assets/scenes/oceanguard-future.webp';

// Presentation-only media classification: documentary (real photographs), diagram
// (project illustrations), projection (fictional future imagery). Width/height are
// the intrinsic pixel sizes, used to reserve layout space before decoding.
export const conceptualScenes = {
  aquagenesis: { src: aquagenesis, kind: 'projection', width: 1440, height: 810, alt: 'Une tour imaginaire de captage de l’humidité se dresse au-dessus des dunes du Sahel.' },
  terrapulse: { src: terrapulse, kind: 'projection', width: 1440, height: 810, alt: 'Une ville imaginaire en terrasses, avec des jardins suspendus, des passerelles et des ombrières solaires.' },
  oceanguard: { src: oceanguard, kind: 'projection', width: 1440, height: 810, alt: 'Une bouée scientifique futuriste au premier plan, avec une station flottante et des robots sous-marins.' },
  atlas: { src: atlas, kind: 'diagram', width: 1200, height: 680, alt: 'Maquette isométrique d’un littoral fictif, avec trois bouées, des bâtiments et des lignes de profondeur' },
  cooling: { src: cooling, kind: 'diagram', width: 1200, height: 680, alt: 'Installation fictive de rafraîchissement collectif, avec toit solaire, bassin et arbres dans un îlot urbain' },
  dart: { src: dart, kind: 'diagram', width: 1200, height: 680, alt: 'Vue d’artiste de la sonde DART et de ses panneaux solaires en approche de Dimorphos devant Didymos, sans respect des échelles' },
  desert: { src: desert, kind: 'diagram', width: 1200, height: 680, alt: 'Reconstitution conceptuelle d’un véhicule d’expédition dans les dunes du Namib au crépuscule' },
  refuge: { src: refuge, kind: 'diagram', width: 1200, height: 680, alt: 'Refuge de montagne fictif et trois balises radio reliées à travers le relief' },
};

export const art = {
  carina: {
    src: carina, kind: 'documentary', width: 1080, height: 625, alt: 'Crête de gaz orangée sur un fond étoilé bleu, dans la nébuleuse de la Carène',
    caption: 'Falaises cosmiques, NGC 3324 · Webb / NIRCam, 2022',
    credit: 'NASA, ESA, CSA, and STScI', url: 'https://esawebb.org/images/weic2205a/',
  },
  pluto: {
    src: pluto, kind: 'documentary', width: 1200, height: 830, alt: 'Disque de Pluton, dont la plaine claire en forme de cœur se détache en fausses couleurs',
    caption: 'Pluton en fausses couleurs · New Horizons, 2015',
    credit: 'NASA/JHUAPL/SwRI', url: 'https://science.nasa.gov/resource/pluto-dazzles-in-false-color/',
  },
  coast: {
    src: coast, kind: 'documentary', width: 1090, height: 726, alt: 'Vue Landsat de l’entrée du bassin d’Arcachon, avec bancs de sable et dune côtière',
    caption: 'Bassin d’Arcachon · Landsat 8, 2024 · image de contexte',
    credit: 'NASA Earth Observatory / Wanmei Liang, données Landsat de l’USGS',
    url: 'https://science.nasa.gov/earth/earth-observatory/a-morphing-monument-of-sand-154130/',
  },
};

export const labels = { archive: 'Archive documentée', challenge: 'Défi historique', fiction: 'Fiction prospective' };

export const exhibitsGuide = {
  mrna: { art: 'biology', next: 'malaria', legacy: 'Comparer recherche fondamentale et déploiement sur le terrain.' },
  malaria: { art: 'biology', next: 'mrna', legacy: 'Voir un autre parcours de recherche et de santé publique.' },
  alphago: { art: 'compute', next: 'transformer', legacy: 'Explorer un autre type de décision computationnelle.' },
  transformer: { art: 'signal' },
  pluton: { art: 'pluto', milestone: 'Cap sur Pluton', why: 'Le survol a permis de comparer des paysages et des glaces à la surface de Pluton.', next: 'webb', legacy: 'Deux instruments, deux façons d’observer des mondes lointains.' },
  ligo: { art: 'signal', milestone: 'Un signal gravitationnel', why: 'Un signal mesuré par deux détecteurs ouvre une autre manière d’étudier l’Univers.', next: 'namib', legacy: 'Que vaut un signal sans indication de son origine ?' },
  kigali: { art: 'climate', milestone: 'L’accord de Kigali', why: 'Un accord international prévoit une baisse progressive des hydrofluorocarbures.', next: 'froid', legacy: 'Imaginer le refroidissement de quartiers dans un futur plus chaud.' },
  namib: { art: 'desert', milestone: 'Seul dans le Namib', why: 'Le défi historique confronte le visiteur à une information ancienne au moment de prendre une décision.', next: 'refuges', legacy: 'Une station isolée doit elle aussi vérifier l’heure du dernier contrôle quand la liaison est coupée.' },
  surf: { art: 'coast', milestone: 'Observer le littoral', why: 'Un carnet structuré permet de distinguer une observation, sa date et le temps passé dans l’eau.', next: 'rivage', legacy: 'Dans un atlas fictif, comment publier ce que l’on observe sans surinterpréter ?' },
  webb: { art: 'carina', milestone: 'La Carène dans l’infrarouge', why: 'La caméra NIRCam permet de voir des étoiles que la poussière masquait dans certaines observations.', next: 'rivage', legacy: 'Passer de l’instrument à la preuve, du télescope aux relevés d’une bouée.' },
  dart: { art: 'dart', milestone: 'Une orbite modifiée', why: 'Une mesure suivie dans le temps permet de vérifier l’effet d’un impact délibéré.', next: 'webb', legacy: 'Comparer deux manières de rendre une mesure interprétable.' },
  refuges: { art: 'aquagenesis', milestone: 'AquaGenesis', next: 'namib', legacy: 'Au Namib, une coupure oblige déjà à vérifier l’heure du dernier relevé.' },
  froid: { art: 'terrapulse', milestone: 'TerraPulse', next: 'kigali', legacy: 'L’accord de Kigali éclaire le choix des fluides frigorigènes. TerraPulse pose aussi la question des besoins en froid.' },
  rivage: { art: 'oceanguard', milestone: 'OceanGuard', next: 'surf', legacy: 'Le carnet de surf apprend à dater et situer une observation avant de la rapprocher d’autres pièces.' },
};

export const narrativeChapters = [
  { period: '2006–2026', title: 'L’humanité découvre' },
  { id: 'refuges', period: '2034', title: 'L’humanité s’adapte' },
  { id: 'froid', period: '2041', title: 'L’humanité se transforme' },
  { id: 'rivage', period: '2046', title: 'L’humanité coopère' },
];

export function exhibitChapter(id) {
  return narrativeChapters.find(chapter => chapter.id === id);
}
