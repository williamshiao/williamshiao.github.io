/** Every UI string in both languages. Read it through `t(lang)`. */

export type Lang = "en" | "fr";

export const LANGS: Lang[] = ["en", "fr"];

const en = {
  siteTitle: "William Shiao",
  metaDescription:
    "William Shiao, software engineer and UX designer in Montréal. UX case studies, engineering and game projects, and illustrations.",
  skipToContent: "Skip to content",
  navLabel: "Main",
  navHome: "William Shiao, home",
  navWork: "Work",
  navAbout: "About",
  navArt: "Art",
  navResume: "Resume",
  resumeNote: "",
  navContact: "Contact",
  navMenu: "Menu",
  themeToggle: "Dark mode",
  languageName: "Français",
  languageShort: "FR",
  pauseMotion: "Pause motion",

  heroRole: "Software Engineer · UX Designer",
  heroValue: "I build tools and interfaces people enjoy using, from VFX pipelines to mobile apps.",
  heroAvailability: "Available now for roles in and around Greater Montréal.",
  heroSeeWork: "See my work",
  heroResume: "Resume (PDF)",

  workTitle: "Selected work",
  workReadCaseStudy: "Read the case study",
  workBack: "All work",
  caseContext: "Context",
  caseProblem: "Problem and users",
  caseProcess: "Process",
  caseDecisions: "Key decisions",
  caseOutcome: "Outcome",
  caseRetro: "What I would do differently",

  projectsTitle: "Engineering and games",
  projectsIntro: "Engines, tools and games I've built. Most have a demo you can watch or play.",
  projectsEngineeringHeading: "Engineering",
  projectsGamesHeading: "Games",
  projectsLinkVideo: "Watch demo",
  projectsLinkPlay: "Play on itch.io",
  projectsLinkPage: "View project",

  aboutTitle: "About",
  aboutTimelineLink: "See my full journey",
  aboutBody: [
    "I'm a software engineer in Montréal, now studying usability and user experience at Polytechnique Montréal after a software engineering degree at ÉTS.",
    "I've built CI/CD pipelines for AAA games at Frima Studio, VFX pipeline tools at Cinesite, and test automation at Equisoft.",
    "Outside of work I draw and animate, and I climb competitively.",
  ],
  aboutPhotoAlt: "William Shiao, smiling, in round glasses and a blue jacket.",
  journeyTitle: "My journey",
  journeyIntro: "Software engineering, film and game pipelines, and now usability and UX. The path so far.",

  contactTitle: "Get in touch",
  contactIntro: "Have a project, an opportunity, or just want to say hi? Reach out, I'd love to hear from you.",
  contactEmailLabel: "Email",
  contactGithubLabel: "GitHub",
  contactLinkedinLabel: "LinkedIn",
  contactCopy: "Copy email",
  contactCopied: "Email copied",
  contactLocationLabel: "Location",
  contactLocation: "Montréal, Québec",
  contactLanguagesLabel: "Languages",
  contactLanguages: "English and French",
  contactAvailabilityLabel: "Availability",

  artTitle: "Art",
  artIntro: "A few personal drawings. See the rest of my portfolio on ArtStation.",
  artArtstationLabel: "View full portfolio on ArtStation",
  artSeeAll: "See all art",

  notFoundTitle: "Page not found",
  notFoundBody: "This page doesn't exist or has moved.",
  notFoundHome: "Go to the home page",

  /** Meta description of a case study, before its context. The title is
   * already beside it in search results and link previews.
   * TODO(WILLIAM): once the outcomes are written, they make a better description. */
  caseStudyMetaPrefix: "UX case study:",
};

export type Strings = typeof en;
export type StringKey = keyof Strings;

const fr: Strings = {
  siteTitle: "William Shiao",
  metaDescription:
    "William Shiao, ingénieur logiciel et designer UX à Montréal. Études de cas UX, projets d'ingénierie et de jeux vidéo, et illustrations.",
  skipToContent: "Aller au contenu",
  navLabel: "Principale",
  navHome: "William Shiao, accueil",
  navWork: "Projets",
  navAbout: "À propos",
  navArt: "Art",
  navResume: "CV",
  resumeNote: "en anglais",
  navContact: "Contact",
  navMenu: "Menu",
  themeToggle: "Mode sombre",
  languageName: "English",
  languageShort: "EN",
  pauseMotion: "Mettre l'animation en pause",

  heroRole: "Ingénieur logiciel · Designer UX",
  heroValue:
    "Je conçois des outils et des interfaces agréables à utiliser, des pipelines VFX aux applications mobiles.",
  heroAvailability: "Disponible dès maintenant pour un poste dans le Grand Montréal et les environs.",
  heroSeeWork: "Voir mes projets",
  heroResume: "CV (PDF, en anglais)",

  workTitle: "Projets choisis",
  workReadCaseStudy: "Lire l'étude de cas",
  workBack: "Tous les projets",
  caseContext: "Contexte",
  caseProblem: "Problème et utilisateurs",
  caseProcess: "Démarche",
  caseDecisions: "Décisions clés",
  caseOutcome: "Résultats",
  caseRetro: "Ce que je ferais autrement",

  projectsTitle: "Ingénierie et jeux",
  projectsIntro: "Des moteurs, des outils et des jeux que j'ai créés. La plupart ont une démo à regarder ou à jouer.",
  projectsEngineeringHeading: "Ingénierie",
  projectsGamesHeading: "Jeux",
  projectsLinkVideo: "Voir la démo",
  projectsLinkPlay: "Jouer sur itch.io",
  projectsLinkPage: "Voir le projet",

  aboutTitle: "À propos",
  aboutTimelineLink: "Voir tout mon parcours",
  aboutBody: [
    "Je suis ingénieur logiciel à Montréal et j'étudie maintenant l'utilisabilité et l'expérience utilisateur à Polytechnique Montréal, après un baccalauréat en génie logiciel à l'ÉTS.",
    "J'ai conçu des pipelines CI/CD pour des jeux AAA chez Frima Studio, des outils de pipeline VFX chez Cinesite et de l'automatisation de tests chez Equisoft.",
    "En dehors du travail, je dessine, je fais de l'animation et je pratique l'escalade de compétition.",
  ],
  aboutPhotoAlt: "William Shiao, souriant, avec des lunettes rondes et un manteau bleu.",
  journeyTitle: "Mon parcours",
  journeyIntro:
    "Génie logiciel, pipelines de cinéma et de jeux vidéo, et maintenant utilisabilité et UX. Mon parcours jusqu'ici.",

  contactTitle: "Me contacter",
  contactIntro:
    "Un projet, une opportunité, ou simplement envie de dire bonjour? Écrivez-moi, ça me ferait plaisir d'échanger.",
  contactEmailLabel: "Courriel",
  contactGithubLabel: "GitHub",
  contactLinkedinLabel: "LinkedIn",
  contactCopy: "Copier le courriel",
  contactCopied: "Courriel copié",
  contactLocationLabel: "Lieu",
  contactLocation: "Montréal, Québec",
  contactLanguagesLabel: "Langues",
  contactLanguages: "Anglais et français",
  contactAvailabilityLabel: "Disponibilité",

  artTitle: "Art",
  artIntro: "Quelques dessins personnels. Voyez le reste de mon portfolio sur ArtStation.",
  artArtstationLabel: "Voir le portfolio complet sur ArtStation",
  artSeeAll: "Voir toutes les illustrations",

  notFoundTitle: "Page introuvable",
  notFoundBody: "Cette page n'existe pas ou a été déplacée.",
  notFoundHome: "Aller à l'accueil",

  caseStudyMetaPrefix: "Étude de cas UX :",
};

const STRINGS: Record<Lang, Strings> = { en, fr };

export function t(lang: Lang): Strings {
  return STRINGS[lang];
}
