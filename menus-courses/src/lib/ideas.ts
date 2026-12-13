import type { Recipe } from './types'

/**
 * Idées de plats équilibrés, riches en protéines, adaptés à un enfant.
 * Pour 4 portions. s = commerce conseillé (si vous l'avez), pl = produit de placard.
 */
export interface IdeaIng { name: string; q?: string; u?: string; s?: string; pl?: boolean }
export interface Idea extends Omit<Recipe, 'ings'> { id: string; ings: IdeaIng[]; why: string }

const M = 'primeur-bio', A = 'auchan', B = 'boucher', P = 'poissonnier', X = 'primeur-asiatique'

export const IDEAS: Idea[] = [
  {
    id: 'saumon-patate-douce', name: 'Saumon rôti, patate douce et brocoli', time: 35, servings: 4,
    tags: ['poisson', 'poisson-gras', 'proteines', 'legumes', 'enfant'],
    why: 'Oméga-3 et protéines, une plaque au four, sans effort.',
    ings: [
      { name: 'Pavés de saumon', q: '4', s: P }, { name: 'Patates douces', q: '800', u: 'g', s: M },
      { name: 'Brocoli', q: '1', s: M }, { name: 'Citron', q: '1', s: M }, { name: "Huile d'olive", pl: true, s: A },
    ],
  },
  {
    id: 'dahl-corail', name: 'Dahl de lentilles corail, épinards et riz complet', time: 30, servings: 4,
    tags: ['legumineuses', 'vege', 'proteines', 'complet', 'legumes', 'enfant'],
    why: 'Protéines végétales et fibres, doux pour les petits.',
    ings: [
      { name: 'Lentilles corail', q: '300', u: 'g', s: A, pl: true }, { name: 'Lait de coco', q: '400', u: 'ml', s: X, pl: true },
      { name: 'Tomates concassées', q: '400', u: 'g', s: A, pl: true }, { name: 'Oignon', q: '1', s: M },
      { name: 'Gingembre', q: '1', u: 'morceau', s: X }, { name: 'Épinards frais', q: '200', u: 'g', s: M },
      { name: 'Riz complet', q: '250', u: 'g', s: A, pl: true }, { name: 'Curry en poudre', pl: true, s: X },
    ],
  },
  {
    id: 'bowl-poulet-quinoa', name: 'Bowl poulet, quinoa, avocat et edamame', time: 25, servings: 4,
    tags: ['volaille', 'proteines', 'complet', 'legumes', 'rapide'],
    why: 'Repas de récupération après le sport : protéines et glucides complexes.',
    ings: [
      { name: 'Blancs de poulet', q: '500', u: 'g', s: B }, { name: 'Quinoa', q: '250', u: 'g', s: A, pl: true },
      { name: 'Avocats', q: '2', s: M }, { name: 'Edamame', q: '200', u: 'g', s: X },
      { name: 'Concombre', q: '1', s: M }, { name: 'Sauce soja', pl: true, s: X },
    ],
  },
  {
    id: 'omelette-epinards-feta', name: 'Omelette épinards-feta et pain complet', time: 15, servings: 4,
    tags: ['oeufs', 'vege', 'proteines', 'rapide', 'enfant'],
    why: 'Le soir pressé : prêt en 15 minutes.',
    ings: [
      { name: 'Œufs', q: '8', s: M }, { name: 'Épinards frais', q: '300', u: 'g', s: M },
      { name: 'Feta', q: '150', u: 'g', s: A }, { name: 'Pain complet', q: '1', s: A },
    ],
  },
  {
    id: 'chili-sin-carne', name: 'Chili sin carne et riz complet', time: 40, servings: 4,
    tags: ['legumineuses', 'vege', 'proteines', 'complet', 'legumes'],
    why: 'Haricots et riz : protéines complètes, se réchauffe très bien.',
    ings: [
      { name: 'Haricots rouges', q: '2', u: 'boîtes', s: A, pl: true }, { name: 'Maïs', q: '1', u: 'boîte', s: A, pl: true },
      { name: 'Poivrons', q: '2', s: M }, { name: 'Oignon', q: '1', s: M },
      { name: 'Tomates concassées', q: '800', u: 'g', s: A, pl: true }, { name: 'Riz complet', q: '250', u: 'g', s: A, pl: true },
      { name: 'Cumin', pl: true, s: X },
    ],
  },
  {
    id: 'cabillaud-papillote', name: 'Cabillaud en papillote, courgettes et riz', time: 30, servings: 4,
    tags: ['poisson', 'proteines', 'legumes', 'enfant'],
    why: 'Poisson blanc maigre, très doux en goût pour un enfant.',
    ings: [
      { name: 'Filets de cabillaud', q: '600', u: 'g', s: P }, { name: 'Courgettes', q: '3', s: M },
      { name: 'Tomates cerises', q: '250', u: 'g', s: M }, { name: 'Citron', q: '1', s: M },
      { name: 'Riz basmati', q: '250', u: 'g', s: A, pl: true },
    ],
  },
  {
    id: 'curry-pois-chiches', name: 'Curry de pois chiches et chou-fleur', time: 35, servings: 4,
    tags: ['legumineuses', 'vege', 'proteines', 'legumes'],
    why: 'Deux portions de légumes et des protéines végétales.',
    ings: [
      { name: 'Pois chiches', q: '2', u: 'boîtes', s: A, pl: true }, { name: 'Chou-fleur', q: '1', s: M },
      { name: 'Lait de coco', q: '400', u: 'ml', s: X, pl: true }, { name: 'Pâte de curry', q: '2', u: 'c. à soupe', s: X, pl: true },
      { name: 'Riz basmati', q: '250', u: 'g', s: A, pl: true }, { name: 'Coriandre', q: '1', u: 'botte', s: X },
    ],
  },
  {
    id: 'boulettes-boeuf-semoule', name: 'Boulettes de bœuf, semoule complète et légumes rôtis', time: 40, servings: 4,
    tags: ['viande-rouge', 'proteines', 'complet', 'legumes', 'enfant'],
    why: 'Fer et protéines ; les boulettes plaisent aux enfants.',
    ings: [
      { name: 'Bœuf haché', q: '500', u: 'g', s: B }, { name: 'Semoule complète', q: '250', u: 'g', s: A, pl: true },
      { name: 'Courgettes', q: '2', s: M }, { name: 'Poivrons', q: '2', s: M },
      { name: 'Yaourt grec', q: '200', u: 'g', s: A },
    ],
  },
  {
    id: 'wok-tofu-soba', name: 'Wok de tofu, brocoli et nouilles soba', time: 20, servings: 4,
    tags: ['vege', 'proteines', 'legumes', 'rapide'],
    why: 'Tofu et sarrasin : protéines végétales, en 20 minutes.',
    ings: [
      { name: 'Tofu ferme', q: '400', u: 'g', s: X }, { name: 'Brocoli', q: '1', s: M },
      { name: 'Nouilles soba', q: '250', u: 'g', s: X, pl: true }, { name: 'Poivrons', q: '1', s: M },
      { name: 'Gingembre', q: '1', u: 'morceau', s: X }, { name: 'Sauce soja', pl: true, s: X },
      { name: 'Graines de sésame', pl: true, s: X },
    ],
  },
  {
    id: 'lentilles-maquereau', name: 'Salade tiède de lentilles vertes et maquereau', time: 30, servings: 4,
    tags: ['poisson', 'poisson-gras', 'legumineuses', 'proteines'],
    why: 'Poisson gras et légumineuses dans le même plat.',
    ings: [
      { name: 'Lentilles vertes', q: '300', u: 'g', s: A, pl: true }, { name: 'Filets de maquereau', q: '4', s: P },
      { name: 'Échalote', q: '1', s: M }, { name: 'Roquette', q: '100', u: 'g', s: M },
      { name: 'Moutarde', pl: true, s: A },
    ],
  },
  {
    id: 'poulet-citron-haricots', name: 'Poulet rôti au citron, pommes de terre et haricots verts', time: 50, servings: 4,
    tags: ['volaille', 'proteines', 'legumes', 'enfant'],
    why: 'Le classique du dimanche, avec des restes pour le lundi.',
    ings: [
      { name: 'Cuisses de poulet', q: '4', s: B }, { name: 'Pommes de terre', q: '800', u: 'g', s: M },
      { name: 'Haricots verts', q: '400', u: 'g', s: M }, { name: 'Citron', q: '1', s: M },
      { name: 'Ail', q: '1', u: 'tête', s: M },
    ],
  },
  {
    id: 'pates-thon-tomate', name: 'Pâtes complètes, thon et sauce tomate', time: 20, servings: 4,
    tags: ['poisson', 'proteines', 'complet', 'rapide', 'enfant'],
    why: 'Placard + 20 minutes : le dépannage équilibré.',
    ings: [
      { name: 'Pâtes complètes', q: '400', u: 'g', s: A, pl: true }, { name: 'Thon au naturel', q: '2', u: 'boîtes', s: A, pl: true },
      { name: 'Tomates concassées', q: '400', u: 'g', s: A, pl: true }, { name: 'Basilic', q: '1', u: 'botte', s: M },
    ],
  },
  {
    id: 'shakshuka-pois-chiches', name: 'Shakshuka aux pois chiches', time: 30, servings: 4,
    tags: ['oeufs', 'legumineuses', 'vege', 'proteines', 'legumes'],
    why: 'Œufs + pois chiches : un plat complet en une poêle.',
    ings: [
      { name: 'Œufs', q: '6', s: M }, { name: 'Tomates concassées', q: '800', u: 'g', s: A, pl: true },
      { name: 'Poivrons', q: '2', s: M }, { name: 'Pois chiches', q: '1', u: 'boîte', s: A, pl: true },
      { name: 'Oignon', q: '1', s: M }, { name: 'Pain complet', q: '1', s: A }, { name: 'Cumin', pl: true, s: X },
    ],
  },
  {
    id: 'riz-saute-crevettes', name: 'Riz sauté aux crevettes, petits pois et œuf', time: 20, servings: 4,
    tags: ['poisson', 'oeufs', 'proteines', 'rapide', 'enfant'],
    why: 'Idéal avec le riz de la veille.',
    ings: [
      { name: 'Crevettes décortiquées', q: '400', u: 'g', s: P }, { name: 'Riz basmati', q: '250', u: 'g', s: A, pl: true },
      { name: 'Petits pois', q: '300', u: 'g', s: M }, { name: 'Œufs', q: '3', s: M },
      { name: 'Sauce soja', pl: true, s: X }, { name: 'Oignons nouveaux', q: '1', u: 'botte', s: X },
    ],
  },
  {
    id: 'sardines-tartines', name: 'Tartines de sardines, avocat et salade de crudités', time: 15, servings: 4,
    tags: ['poisson', 'poisson-gras', 'proteines', 'rapide'],
    why: 'Poisson gras sans cuisson, pour un soir léger.',
    ings: [
      { name: 'Sardines à l’huile', q: '2', u: 'boîtes', s: A, pl: true }, { name: 'Avocats', q: '2', s: M },
      { name: 'Pain complet', q: '1', s: A }, { name: 'Carottes', q: '4', s: M }, { name: 'Citron', q: '1', s: M },
    ],
  },
  {
    id: 'dinde-patates-haricots', name: 'Escalopes de dinde, purée de patate douce', time: 25, servings: 4,
    tags: ['volaille', 'proteines', 'legumes', 'rapide', 'enfant'],
    why: 'Viande maigre très riche en protéines.',
    ings: [
      { name: 'Escalopes de dinde', q: '4', s: B }, { name: 'Patates douces', q: '800', u: 'g', s: M },
      { name: 'Haricots verts', q: '400', u: 'g', s: M },
    ],
  },
]
