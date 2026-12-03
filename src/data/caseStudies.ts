import type { Localized } from "../i18n/localized";

export interface CaseStudy {
  slug: string;
  title: Localized;
  /** Course or client, shown above the outcome. */
  context: Localized;
  /** One line: what changed because of the work. */
  outcome: Localized;
}

// William confirmed these three and the permissions (Dec 2026). The written
// content, artifacts and outcomes are still to come from him.
export const caseStudies: CaseStudy[] = [
  {
    slug: "team-mobile-app",
    title: {
      en: "A team mobile app, from research to prototype",
      fr: "Une application mobile en équipe, de la recherche au prototype",
    },
    context: { en: "IND8402A, Polytechnique Montréal", fr: "IND8402A, Polytechnique Montréal" },
    outcome: {
      en: "TODO(WILLIAM): one-line outcome",
      fr: "TODO(WILLIAM) : résultat en une ligne",
    },
  },
  {
    slug: "magsim-research-plan",
    title: { en: "A user research plan for MAGSim", fr: "Un plan de recherche utilisateur pour MAGSim" },
    context: {
      en: "IND8407, Polytechnique Montréal, with CHU Sainte-Justine",
      fr: "IND8407, Polytechnique Montréal, avec le CHU Sainte-Justine",
    },
    outcome: {
      en: "TODO(WILLIAM): one-line outcome (anonymize participants)",
      fr: "TODO(WILLIAM) : résultat en une ligne (anonymiser les participants)",
    },
  },
  {
    slug: "portfolio-redesign",
    title: { en: "Redesigning this portfolio", fr: "Refonte de ce portfolio" },
    context: { en: "Personal project", fr: "Projet personnel" },
    outcome: {
      en: "TODO(WILLIAM): one-line outcome",
      fr: "TODO(WILLIAM) : résultat en une ligne",
    },
  },
];
