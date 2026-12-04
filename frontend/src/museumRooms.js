export const museumRooms = [
  { id: 'exploration', title: 'Au-delà des étoiles', theme: 'Espace et exploration', icon: 'orbit', art: 'carina', open: true,
    intro: 'Voir plus loin, c’est apprendre à lire de nouveaux signaux.',
    question: 'Que révèle un instrument que nos yeux seuls ne peuvent pas distinguer ?',
    featured: 'webb', exhibits: ['pluton', 'ligo', 'namib', 'webb', 'dart'], connection: 'rivage',
    accent: '#8eb6ec', point: [20, 23] },
  { id: 'health', title: 'Réinventer la vie', theme: 'Médecine et biotechnologies', icon: 'health', art: 'biology', open: true, featured: 'mrna', exhibits: ['mrna', 'malaria'], connection: 'froid', question: 'Comment une découverte fondamentale se transforme-t-elle en outil de santé ?',
    intro: 'Les découvertes qui changent notre compréhension du vivant et du soin.', accent: '#e0a3b6', point: [50, 16] },
  { id: 'computing', title: 'L’intelligence augmentée', theme: 'Informatique, IA et robotique', icon: 'compute', art: 'compute', open: true, featured: 'alphago', exhibits: ['alphago', 'transformer'], question: 'Comment un système sélectionne-t-il les informations utiles ?',
    intro: 'Des machines qui calculent, apprennent et aident à agir.', accent: '#a9b4e0', point: [80, 23] },
  { id: 'sustainability', title: 'Une planète durable', theme: 'Énergie et durabilité', icon: 'leaf', art: 'climate', open: true, featured: 'kigali', exhibits: ['kigali', 'froid'], connection: 'froid', question: 'Comment préserver le confort en limitant les coûts pour le climat ?',
    intro: 'Les choix collectifs qui changent nos façons de produire et de vivre.', accent: '#a9cf94', point: [20, 77] },
  { id: 'oceans', title: 'Les gardiens de l’océan', theme: 'Océans et environnement', icon: 'wave', art: 'coast', open: true,
    intro: 'Du carnet de surf aux capteurs du futur, apprendre à lire un littoral.',
    question: 'Comment passer d’un signalement à une publication utile, sans transformer un indice en preuve ?',
    featured: 'rivage', exhibits: ['surf', 'rivage'], connection: 'webb',
    accent: '#74c4ba', point: [50, 84] },
  { id: 'future', title: 'Le monde de demain', theme: 'Inventions et innovations du futur', icon: 'future', open: true, featured: 'refuges', exhibits: ['refuges', 'froid', 'rivage'], connection: 'namib', question: 'Comment partager l’eau, la fraîcheur et les observations dont chacun dépend ?',
    intro: 'Trois futurs possibles : accéder à l’eau, adapter un quartier et observer le littoral ensemble.', accent: '#e2b87c', point: [80, 77] },
];

export function roomKeywords(exhibitId) {
  return museumRooms.filter(room => room.exhibits.includes(exhibitId)).map(room => room.title + ' ' + room.theme).join(' ');
}
