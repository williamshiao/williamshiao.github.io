import type { Localized } from "../i18n/localized";

export interface CaseStudy {
  slug: string;
  title: Localized;
  /** One line: what changed because of the work. */
  outcome: Localized;
}

// TODO(WILLIAM): pick the three case studies (see the redesign brief, P2.2)
// and supply their content. This one entry is the shell for the route and
// the home-page card until then.
export const caseStudies: CaseStudy[] = [
  {
    slug: "portfolio-redesign",
    title: { en: "Redesigning this portfolio", fr: "Refonte de ce portfolio" },
    outcome: {
      en: "TODO(WILLIAM): one-line outcome",
      fr: "TODO(WILLIAM) : résultat en une ligne",
    },
  },
];
