import type { ImageMetadata } from "astro";
import type { Localized } from "../i18n/localized";
import physicsEngine from "../assets/projects/physics-engine.jpg";
import ornithopter from "../assets/projects/ornithopter.jpg";
import polyDefense from "../assets/projects/poly-defense.jpg";
import loneRanger from "../assets/projects/lone-ranger.jpg";

export type ProjectGroup = "engineering" | "games";

export type ProjectLinkKind = "video" | "play" | "page";

export interface Project {
  id: string;
  group: ProjectGroup;
  title: Localized;
  year: string;
  tags: string[];
  /** Two sentences: what it is and what was built. */
  summary: Localized;
  /** "Solo" or "Team of N". Missing means William still has to supply it. */
  role?: Localized;
  /** A still from the demo. Missing means William still has to supply it. */
  image?: { src: ImageMetadata; alt: Localized };
  /** Missing means William still has to supply it. */
  link?: { url: string; kind: ProjectLinkKind };
}

export const projects: Project[] = [
  {
    id: "physics-engine",
    group: "engineering",
    title: { en: "Physics Simulation Engine", fr: "Moteur de simulation physique" },
    year: "2022",
    tags: ["C++"],
    summary: {
      en: "A C++ particle simulator with cloth, beam and rope examples and switchable Gauss-Seidel, Jacobi and Cholesky solvers. It implements Iterative Closest Point and numerical integration, optimized for CPU memory use and speed.",
      fr: "Un simulateur de particules en C++ avec des exemples de tissu, de poutre et de corde, et des solveurs Gauss-Seidel, Jacobi et Cholesky interchangeables. Il implémente l'algorithme Iterative Closest Point et l'intégration numérique, optimisés pour la mémoire et la vitesse.",
    },
    image: {
      src: physicsEngine,
      alt: {
        en: "A grid of red particles joined by springs, deforming like cloth, next to a panel of solver controls.",
        fr: "Une grille de particules rouges reliées par des ressorts qui se déforme comme un tissu, à côté d'un panneau de contrôle des solveurs.",
      },
    },
    link: { url: "https://youtu.be/bOhFWAoF8_Q", kind: "video" },
  },
  {
    id: "graphics-engine",
    group: "engineering",
    title: { en: "3D Graphics Engine", fr: "Moteur graphique 3D" },
    year: "2022",
    tags: ["OpenGL", "GLSL", "ImGui"],
    summary: {
      en: "A rendering pipeline built from scratch in OpenGL and GLSL, with custom lighting models, shadow mapping and skeletal animation. ImGui panels tune its parameters live for debugging.",
      fr: "Un pipeline de rendu construit de zéro en OpenGL et GLSL, avec des modèles d'éclairage personnalisés, du shadow mapping et de l'animation squelettique. Des panneaux ImGui ajustent ses paramètres en direct pour le débogage.",
    },
  },
  {
    id: "ornithopter",
    group: "engineering",
    title: { en: "Ornithopter", fr: "Ornithoptère" },
    year: "2019",
    tags: ["AutoCAD", "SolidWorks", "C", "Atmel Studio"],
    summary: {
      en: "A flapping-wing aircraft designed in AutoCAD and SolidWorks, then built by hand from the 2D drawings. Its microcontroller, programmed in C with Atmel Studio, drives the wing motion.",
      fr: "Un aéronef à ailes battantes conçu dans AutoCAD et SolidWorks, puis fabriqué à la main à partir des dessins 2D. Son microcontrôleur, programmé en C avec Atmel Studio, commande le battement des ailes.",
    },
    image: {
      src: ornithopter,
      alt: {
        en: "The small ornithopter flying low over a gym floor.",
        fr: "Le petit ornithoptère volant à basse altitude au-dessus du plancher d'un gymnase.",
      },
    },
    link: { url: "https://youtu.be/RhWuqH-fddU", kind: "video" },
  },
  {
    id: "poly-defense",
    group: "games",
    title: { en: "Poly Defense", fr: "Poly Defense" },
    year: "2024",
    tags: ["Unity", "C#", "Mixed Reality"],
    summary: {
      en: "A mixed reality game built in Unity that places animated toy planes in the player's real room. The player scores points against a timer.",
      fr: "Un jeu en réalité mixte réalisé dans Unity qui fait voler des avions jouets animés dans la vraie pièce du joueur. Le joueur marque des points contre la montre.",
    },
    image: {
      src: polyDefense,
      alt: {
        en: "Cartoon planes flying over a real staircase, with a timer and score overlaid.",
        fr: "Des avions de dessin animé volant au-dessus d'un vrai escalier, avec un chronomètre et un pointage affichés.",
      },
    },
    link: { url: "https://youtu.be/6FHY8toK5C0", kind: "video" },
  },
  {
    id: "lone-ranger",
    group: "games",
    title: { en: "Lone Ranger", fr: "Lone Ranger" },
    year: "2023",
    tags: ["Unity", "C#", "PC"],
    summary: {
      en: "A 3D PC game made in Unity, including its world and level design. It is published on itch.io.",
      fr: "Un jeu PC en 3D réalisé dans Unity, incluant la conception de son monde et de ses niveaux. Il est publié sur itch.io.",
    },
    image: {
      src: loneRanger,
      alt: {
        en: "A grey silhouetted landscape of giant swords planted in rocky ground, with a winged figure in the sky.",
        fr: "Un paysage gris en silhouette, fait d'épées géantes plantées dans un sol rocheux, avec une silhouette ailée dans le ciel.",
      },
    },
    link: { url: "https://colorfulways.itch.io/lone-ranger", kind: "play" },
  },
  {
    id: "hole-in-the-wall",
    group: "games",
    title: { en: "Hole In The Wall", fr: "Hole In The Wall" },
    year: "2024",
    tags: ["Unity", "C#", "Leap Motion"],
    summary: {
      en: "An interactive 3D installation built in Unity. Players control it with their hands through a Leap Motion sensor.",
      fr: "Une installation 3D interactive réalisée dans Unity. Les joueurs la contrôlent avec leurs mains grâce à un capteur Leap Motion.",
    },
    link: { url: "https://rb.gy/lc6v7w", kind: "page" },
  },
];
