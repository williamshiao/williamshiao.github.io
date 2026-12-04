import type { ImageMetadata } from "astro";
import type { Localized } from "../i18n/localized";

const ART_FILES = import.meta.glob<{ default: ImageMetadata }>("../assets/art/*.jpg", { eager: true });

/** The optimizable source image for src/assets/art/<name>.jpg. */
function artImage(name: string): ImageMetadata {
  const file = ART_FILES[`../assets/art/${name}.jpg`];
  if (!file) throw new Error(`Missing artwork image: src/assets/art/${name}.jpg`);
  return file.default;
}

export interface Artwork {
  id: string;
  /** The title as published on ArtStation. */
  title: string;
  year: string;
  image: ImageMetadata;
  url: string;
  /** What the image shows, for people who can't see it. */
  alt: Localized;
  /** Set when the piece depicts someone else's character or game. */
  fanArt?: Localized;
}

export const ARTSTATION_URL = "https://www.artstation.com/williamshiao";

/** The ids shown on the home page, in order. */
export const FEATURED_ART_IDS = ["scythe-contest", "fantasy-forest", "jinx"];

export const artworks: Artwork[] = [
  {
    id: "scythe-contest",
    title: "Scythe Design Contest Entry - FFXIV",
    year: "2024",
    image: artImage("scythe-contest"),
    url: "https://www.artstation.com/artwork/5vLPGE",
    alt: {
      en: "A design sheet for a scythe built from a katana, a gunblade and a broken spear, drawn from the front, the side and folded, with handwritten notes.",
      fr: "Une planche de conception d'une faux faite d'un katana, d'une lame-pistolet et d'une lance brisée, dessinée de face, de côté et repliée, avec des notes manuscrites.",
    },
    fanArt: {
      en: "Fan art: Final Fantasy XIV weapon design contest",
      fr: "Fan art : concours de conception d'armes de Final Fantasy XIV",
    },
  },
  {
    id: "jinx",
    title: "Jinx",
    year: "2021",
    image: artImage("jinx"),
    url: "https://www.artstation.com/artwork/18yYxG",
    alt: {
      en: "Jinx laughing with her eyes shut, long blue braids swinging, holding up a trigger in front of a pink and yellow explosion.",
      fr: "Jinx qui rit les yeux fermés, ses longues tresses bleues au vent, brandissant un détonateur devant une explosion rose et jaune.",
    },
    fanArt: { en: "Fan art: Jinx (League of Legends)", fr: "Fan art : Jinx (League of Legends)" },
  },
  {
    id: "fantasy-forest",
    title: "Fantasy Forest background",
    year: "2021",
    image: artImage("fantasy-forest"),
    url: "https://www.artstation.com/artwork/lxnJ05",
    alt: {
      en: "A forest clearing framed by twisting trees with pink flowers, a small masked creature peeking out of a hollow and a beach in the distance.",
      fr: "Une clairière encadrée d'arbres tordus aux fleurs roses, une petite créature masquée qui sort d'un creux et une plage au loin.",
    },
  },
  {
    id: "red-samurai",
    title: "Red Samurai",
    year: "2020",
    image: artImage("red-samurai"),
    url: "https://www.artstation.com/artwork/184LeG",
    alt: {
      en: "A blonde warrior in black and steel armor with a red scarf, holding a red katana, a staff with a hanging red crystal beside her.",
      fr: "Une guerrière blonde en armure noire et acier avec un foulard rouge, tenant un katana rouge, à côté d'un bâton d'où pend un cristal rouge.",
    },
  },
  {
    id: "huh",
    title: "Huh?",
    year: "2020",
    image: artImage("huh"),
    url: "https://www.artstation.com/artwork/0nDoZy",
    alt: {
      en: "A black and white comic panel: a skeleton astronaut stares at a smiling star bursting with light, with a speech bubble that says Huh?",
      fr: "Une case de bande dessinée en noir et blanc : un astronaute squelette fixe une étoile souriante qui éclate de lumière, avec une bulle qui dit Huh?",
    },
  },
  {
    id: "spider-gwen-2019",
    title: "Spider Gwen 2019",
    year: "2019",
    image: artImage("spider-gwen-2019"),
    url: "https://www.artstation.com/artwork/dO6dnw",
    alt: {
      en: "A painted comic cover of Spider-Gwen in her white hood, fighting off mechanical tentacles high above pink city buildings.",
      fr: "Une couverture de bande dessinée peinte : Spider-Gwen, capuche blanche, repousse des tentacules mécaniques bien au-dessus d'immeubles roses.",
    },
    fanArt: { en: "Fan art: Spider-Gwen (Marvel)", fr: "Fan art : Spider-Gwen (Marvel)" },
  },
  {
    id: "spider-gwen",
    title: "Spider-Gwen",
    year: "2019",
    image: artImage("spider-gwen"),
    url: "https://www.artstation.com/artwork/KaRO4X",
    alt: {
      en: "An inked comic cover of Spider-Gwen in her white hood, caught among mechanical tentacles high above pink city buildings.",
      fr: "Une couverture de bande dessinée encrée : Spider-Gwen, capuche blanche, prise entre des tentacules mécaniques bien au-dessus d'immeubles roses.",
    },
    fanArt: { en: "Fan art: Spider-Gwen (Marvel)", fr: "Fan art : Spider-Gwen (Marvel)" },
  },
  {
    id: "haunted",
    title: "Haunted",
    year: "2020",
    image: artImage("haunted"),
    url: "https://www.artstation.com/artwork/9mzkZo",
    alt: {
      en: "A masked wanderer in a red cloak holds a glowing yellow shard and a green energy sword, wrapped in swirling teal light.",
      fr: "Un voyageur masqué en cape rouge tient un éclat jaune lumineux et une épée d'énergie verte, enveloppé de tourbillons de lumière turquoise.",
    },
    fanArt: { en: "Fan art: the Drifter (Hyper Light Drifter)", fr: "Fan art : le Drifter (Hyper Light Drifter)" },
  },
  {
    id: "infernal-amumu",
    title: "Infernal Amumu",
    year: "2021",
    image: artImage("infernal-amumu"),
    url: "https://www.artstation.com/artwork/3dkA2D",
    alt: {
      en: "A small mummy outlined in flames sits with glowing white eyes against a smoky background.",
      fr: "Une petite momie bordée de flammes est assise, les yeux blancs et lumineux, sur un fond enfumé.",
    },
    fanArt: { en: "Fan art: Amumu (League of Legends)", fr: "Fan art : Amumu (League of Legends)" },
  },
  {
    id: "future-tracer",
    title: "Future Tracer",
    year: "2020",
    image: artImage("future-tracer"),
    url: "https://www.artstation.com/artwork/xJwZv1",
    alt: {
      en: "Tracer with spiky dark hair and goggles, a glowing device on her chest, surrounded by blue lightning.",
      fr: "Tracer, cheveux foncés en pointes et lunettes, un appareil lumineux sur la poitrine, entourée d'éclairs bleus.",
    },
    fanArt: { en: "Fan art: Tracer (Overwatch)", fr: "Fan art : Tracer (Overwatch)" },
  },
  {
    id: "katarina",
    title: "Katarina",
    year: "2021",
    image: artImage("katarina"),
    url: "https://www.artstation.com/artwork/18GAqK",
    alt: {
      en: "Katarina, red-haired with a scar over one eye, stares ahead in dark armor while red-eyed armored soldiers stand behind her.",
      fr: "Katarina, cheveux roux et cicatrice sur l'œil, regarde droit devant en armure sombre, des soldats aux yeux rouges derrière elle.",
    },
    fanArt: { en: "Fan art: Katarina (League of Legends)", fr: "Fan art : Katarina (League of Legends)" },
  },
  {
    id: "nier-2b",
    title: "Nier Automata's 2B",
    year: "2017",
    image: artImage("nier-2b"),
    url: "https://www.artstation.com/artwork/4qKA2",
    alt: {
      en: "2B in a black dress and blindfold rests her katana on her shoulder, a small floating robot and ruined steel girders behind her.",
      fr: "2B, robe noire et bandeau sur les yeux, appuie son katana sur son épaule, un petit robot flottant et des poutres d'acier en ruine derrière elle.",
    },
    fanArt: { en: "Fan art: 2B (NieR:Automata)", fr: "Fan art : 2B (NieR:Automata)" },
  },
];
