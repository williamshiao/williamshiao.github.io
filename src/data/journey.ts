import type { Localized } from "../i18n/localized";

export type JourneyKind = "work" | "study";

export interface JourneyEntry {
  id: string;
  kind: JourneyKind;
  title: Localized;
  org: string;
  /** Omitted when the org's own name already says where it is. */
  location?: string;
  period: Localized;
  note?: Localized;
  /** At most two, outcome first. */
  highlights?: Localized[];
  tags?: string[];
}

export const journey: JourneyEntry[] = [
  {
    id: "dess-polytechnique",
    kind: "study",
    title: {
      en: "DESS in Usability & User Experience",
      fr: "DESS en utilisabilité et expérience utilisateur",
    },
    org: "Polytechnique Montréal",
    period: { en: "2026 – present", fr: "2026 – présent" },
    note: { en: "In progress", fr: "En cours" },
  },
  {
    id: "ets-bachelor",
    kind: "study",
    title: {
      en: "Baccalaureate in Software Engineering",
      fr: "Baccalauréat en génie logiciel",
    },
    org: "École de technologie supérieure (ÉTS)",
    location: "Montréal",
    period: { en: "Graduated March 2025", fr: "Diplômé en mars 2025" },
    highlights: [
      {
        en: "Built full-stack apps for startup clients in TypeScript, with authentication, NoSQL databases, Docker and Kubernetes (client names withheld under NDA).",
        fr: "Développement d'applications complètes pour des clients en démarrage, en TypeScript, avec authentification, bases de données NoSQL, Docker et Kubernetes (noms des clients confidentiels).",
      },
    ],
    tags: ["TypeScript", "NoSQL", "Docker", "Kubernetes"],
  },
  {
    id: "frima-devops",
    kind: "work",
    title: { en: "DevOps Developer", fr: "Développeur DevOps" },
    org: "Frima Studio",
    location: "Québec",
    period: { en: "Fall 2024", fr: "Automne 2024" },
    note: { en: "Internship", fr: "Stage" },
    highlights: [
      {
        en: "Built 2 internal pipeline tools in Python and refactored 40+ smoke and integration tests.",
        fr: "Création de 2 outils de pipeline internes en Python et refonte de plus de 40 tests de fumée et d'intégration.",
      },
      {
        en: "Automated and sped up the CI/CD pipelines that build and publish AAA games on mobile, console and PC.",
        fr: "Automatisation et accélération des pipelines CI/CD qui compilent et publient des jeux AAA sur mobile, console et PC.",
      },
    ],
    tags: ["CI/CD", "Python"],
  },
  {
    id: "cinesite-pipeline",
    kind: "work",
    title: { en: "Pipeline TD Intern", fr: "Stagiaire Pipeline TD" },
    org: "Cinesite",
    location: "Montréal",
    period: { en: "Summer 2023", fr: "Été 2023" },
    note: { en: "Internship", fr: "Stage" },
    highlights: [
      {
        en: "Credited on TMNT: Mutant Mayhem, The Fall Guy and Gen V.",
        fr: "Crédité au générique de TMNT: Mutant Mayhem, The Fall Guy et Gen V.",
      },
      {
        en: "Built pipeline tools and plugins in Python and C++ for VFX and animation teams working in Maya, Houdini, Nuke, Mari, Gaffer and Unreal Engine.",
        fr: "Création d'outils et de plugiciels de pipeline en Python et C++ pour les équipes VFX et d'animation qui travaillent dans Maya, Houdini, Nuke, Mari, Gaffer et Unreal Engine.",
      },
    ],
    tags: ["Python", "C++", "Maya", "Houdini", "Nuke", "Unreal Engine"],
  },
  {
    id: "equisoft-testing",
    kind: "work",
    title: { en: "Automated Test Specialist", fr: "Spécialiste en tests automatisés" },
    org: "Equisoft",
    location: "Montréal",
    period: { en: "Fall 2021", fr: "Automne 2021" },
    note: { en: "Internship", fr: "Stage" },
    highlights: [
      {
        en: "Wrote and maintained automated regression tests in C#, raising test coverage and cutting manual QA work in an Agile/SCRUM team.",
        fr: "Écriture et maintenance de tests de régression automatisés en C#, ce qui a augmenté la couverture de tests et réduit le travail d'assurance qualité manuel dans une équipe Agile/SCRUM.",
      },
    ],
    tags: ["C#", "Selenium", "JUnit", "JIRA"],
  },
  {
    id: "bois-de-boulogne",
    kind: "study",
    title: {
      en: "College Degree in Computer Science and Mathematics",
      fr: "DEC en informatique et mathématiques",
    },
    org: "Collège de Bois-de-Boulogne",
    location: "Montréal",
    period: { en: "2018", fr: "2018" },
  },
];
