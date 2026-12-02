// SpeedMSK · Muscle atlas data.
// The 404 individual muscle meshes (200 bilateral pairs + 4 median muscles =
// 204 skeletal muscle types) come from subjects/msk/muscle-parts.js, built by
// tools/build_muscle_atlas.py from Z-Anatomy and BodyParts3D.

import { MUSCLE_PARTS, MUSCLE_TYPES } from './muscle-parts.js?v=173';

const cleanKeys = values => {
  const seen = new Set();
  const out = [];
  for (const value of values) {
    if (!value) continue;
    const trimmed = value.trim();
    const low = trimmed.toLowerCase();
    if (!trimmed || seen.has(low)) continue;
    seen.add(low);
    out.push(trimmed);
  }
  return out;
};
const lowerFirst = text => text && !/^[A-Z]{2}/.test(text) ? text[0].toLowerCase() + text.slice(1) : text || '';
const noHyphen = text => text.replace(/-/g, ' ');

const TYPES_BY_KEY = Object.fromEntries(MUSCLE_TYPES.map(type => [type.key, type]));

const PT_HINT_RE = /[áéíóúâêôãõç]|\b(do|da|dos|das|de|e|musculo|musculos|braquial|radial|ulnar|longo|curto|maior|menor|reto|obliquo|vasto|gluteo|peitoral|trapezio|deltoide|escaleno|constritor|levantador|levantadores|abaixador|esfincter|orbicular|bucinador|mentual|risorio|temporal|pe|mao|cabeca|pescoco|dorso|abdome|coxa|perna|ombro|quadril|torax|lombo|halux|dedo|dedos|olho|boca|nariz|supercilio|faringe|palato|lingua|costelas|espinha|esterno|carpo|tarso|multifidos|multifido|rotadores|interespinais|intertransversarios|interosseos|lumbricais|abdutor|adutor|extensor|flexor|oponente|pronador|supinador|tibial|fibular|gastrocnemio|soleo|plantar|popliteo|sartorio|gracil|pectineo|piriforme|obturador|gemeo|quadrado|iliaco|psoas|coracobraquial|anconeo|subescapular|redondo|serrátil|serratil|romboide|esplenio|iliocostal|longissimo|espinal|semiespinal|esternocleidomastoideo|digastrico|platisma)\b/i;

function ptSideWord(ptTypeName, side) {
  const left = side === 'l';
  if (ptTypeName.endsWith('da mão')) return left ? 'esquerda' : 'direita';
  if (ptTypeName.endsWith('do pé')) return left ? 'esquerdo' : 'direito';
  if (/^(Multífidos|Rotadores|Interespinais|Intertransversários|Levantadores das costelas|Interósseos palmares|Interósseos plantares)/.test(ptTypeName)) {
    return left ? 'esquerdos' : 'direitos';
  }
  return left ? 'esquerdo' : 'direito';
}

function buildTypeKeys(type) {
  const base = [type.en, type.pt, type.sayEn, type.sayPt, ...(type.aliases || [])];
  const expanded = [];
  for (const item of base) {
    expanded.push(item);
    const plain = noHyphen(item);
    if (plain !== item) expanded.push(plain);
  }
  if (!/\bmuscle\b/i.test(type.en)) expanded.push(`${type.en} muscle`);
  expanded.push(`músculo ${lowerFirst(type.pt)}`, `musculo ${lowerFirst(type.pt)}`);
  return cleanKeys(expanded);
}

function buildPartKeys(part, type) {
  const base = [
    part.en,
    part.pt,
    noHyphen(part.en),
    noHyphen(part.pt),
    part.pt.replace(/-/g, ''),
  ];

  if (part.side === 'm') {
    return cleanKeys([...base, ...buildTypeKeys(type)]);
  }

  const enSide = part.side === 'l' ? 'Left' : 'Right';
  const ptSide = ptSideWord(type.pt, part.side);
  const ptPrefix = ptSide.endsWith('s') ? 'músculos' : 'músculo';
  const ptPrefixPlain = ptSide.endsWith('s') ? 'musculos' : 'musculo';

  if (!/\bmuscle\b/i.test(part.en)) base.push(`${part.en} muscle`);
  base.push(`${ptPrefix} ${lowerFirst(part.pt)}`, `${ptPrefixPlain} ${lowerFirst(part.pt)}`);

  for (const alias of [type.en, type.pt, type.sayEn, type.sayPt, ...(type.aliases || [])]) {
    if (!alias) continue;
    const clean = alias.trim();
    const plain = noHyphen(clean);
    if (PT_HINT_RE.test(clean)) {
      base.push(`${clean} ${ptSide}`, `${plain} ${ptSide}`);
      if (!/^m[uú]sculos?\b/i.test(clean)) {
        base.push(`${ptPrefix} ${lowerFirst(clean)} ${ptSide}`, `${ptPrefixPlain} ${lowerFirst(clean)} ${ptSide}`);
      }
    } else {
      base.push(`${enSide} ${lowerFirst(clean)}`, `${enSide} ${lowerFirst(plain)}`);
      if (!/\bmuscle\b/i.test(clean) && !/^[A-Z0-9]{2,5}$/.test(clean)) {
        base.push(`${enSide} ${lowerFirst(clean)} muscle`);
      }
    }
  }

  return cleanKeys(base);
}

export const MUSCLE_IMPORTANT = MUSCLE_TYPES.map(type => ({
  key: type.key,
  area: type.area,
  ids: type.ids,
  name: [type.en, type.pt],
  say: [type.sayEn, type.sayPt],
  keys: buildTypeKeys(type),
  cue: type.cue,
  view: type.view,
}));

export const MUSCLE_ALL = MUSCLE_PARTS.map(part => {
  const type = TYPES_BY_KEY[part.type];
  return {
    key: part.id,
    area: part.area,
    ids: [part.id],
    name: [part.en, part.pt],
    say: [part.en, part.pt],
    keys: buildPartKeys(part, type),
    cue: type.cue,
    view: type.view,
  };
});

export const MUSCLE_PROFESSOR_KEYS = MUSCLE_TYPES
  .filter(type => type.professor === true)
  .map(type => type.key);

const PROFESSOR_SET = new Set(MUSCLE_PROFESSOR_KEYS);
export const MUSCLE_PROFESSOR = MUSCLE_IMPORTANT.filter(entry => PROFESSOR_SET.has(entry.key));

export const MUSCLE_MEMBER_NAMES = Object.fromEntries(
  MUSCLE_PARTS.map(part => [part.id, [part.en, part.pt]])
);

export const MUSCLE_IDS = MUSCLE_IMPORTANT.flatMap(entry => entry.ids);

const idsFor = areas => MUSCLE_PARTS
  .filter(part => areas.includes(part.area))
  .map(part => part.id);

export const MUSCLE_AREAS = [
  {
    id: 'all',
    name: ['Whole body', 'Corpo inteiro'],
    view: 'ant',
    ids: MUSCLE_IDS,
    note: [
      '404 individual skeletal muscle meshes (204 muscle types: 200 bilateral pairs and 4 median muscles), combining Z-Anatomy and BodyParts3D.',
      '404 malhas individuais de músculos esqueléticos (204 tipos musculares: 200 pares bilaterais e 4 medianos), combinando Z-Anatomy e BodyParts3D.',
    ],
  },
  {
    id: 'head',
    name: ['Head & face', 'Cabeça e face'],
    view: 'ant',
    ids: idsFor(['head']),
    note: [
      '49 muscle types (96 meshes): facial expression, mastication, extraocular, tongue, palate, pharynx and larynx.',
      '49 tipos musculares (96 malhas): mímica facial, mastigação, extraoculares, língua, palato, faringe e laringe.',
    ],
  },
  {
    id: 'neck',
    name: ['Neck', 'Pescoço'],
    view: 'ant',
    ids: idsFor(['neck']),
    note: [
      '21 muscle types (42 meshes): platysma, sternocleidomastoid, suprahyoid, infrahyoid, scalenes, prevertebral and suboccipital muscles.',
      '21 tipos musculares (42 malhas): platisma, esternocleidomastoideo, supra-hioideos, infra-hioideos, escalenos, pré-vertebrais e suboccipitais.',
    ],
  },
  {
    id: 'back',
    name: ['Back', 'Dorso'],
    view: 'post',
    ids: idsFor(['back']),
    note: [
      '21 muscle types (42 meshes): superficial, intermediate and deep intrinsic back muscles including erector spinae and transversospinales.',
      '21 tipos musculares (42 malhas): músculos superficiais, intermediários e profundos do dorso, incluindo eretor da espinha e transversoespinais.',
    ],
  },
  {
    id: 'thorax',
    name: ['Thorax', 'Tórax'],
    view: 'ant',
    ids: idsFor(['thorax']),
    note: [
      '10 muscle types (19 meshes): thoracohumeral muscles, intercostals, transversus thoracis, levatores costarum and diaphragm.',
      '10 tipos musculares (19 malhas): toracoumerais, intercostais, transverso do tórax, levantadores das costelas e diafragma.',
    ],
  },
  {
    id: 'abdomen',
    name: ['Abdomen', 'Abdome'],
    view: 'ant',
    ids: idsFor(['abdomen']),
    note: [
      '6 muscle types (12 meshes): external and internal obliques, transversus abdominis, rectus abdominis, pyramidalis and quadratus lumborum.',
      '6 tipos musculares (12 malhas): oblíquos externo e interno, transverso do abdome, reto do abdome, piramidal e quadrado lombar.',
    ],
  },
  {
    id: 'pelvis',
    name: ['Pelvic floor', 'Assoalho pélvico'],
    view: 'inf',
    ids: idsFor(['pelvis']),
    note: [
      '6 muscle types (11 meshes): coccygeus, levator ani subdivisions (pubococcygeus, iliococcygeus, puborectalis, puboanalis) and external anal sphincter.',
      '6 tipos musculares (11 malhas): coccígeo, subdivisões do levantador do ânus (pubococcígeo, iliococcígeo, puborretal, puboanal) e esfíncter externo do ânus.',
    ],
  },
  {
    id: 'shoulder_arm',
    name: ['Shoulder & arm', 'Ombro e braço'],
    view: 'ant',
    ids: idsFor(['shoulder_arm']),
    note: [
      '11 muscle types (22 meshes): deltoid, rotator cuff, teres major, anterior flexors and posterior extensors of the arm.',
      '11 tipos musculares (22 malhas): deltoide, manguito rotador, redondo maior, flexores anteriores e extensores posteriores do braço.',
    ],
  },
  {
    id: 'forearm',
    name: ['Forearm', 'Antebraço'],
    view: 'ant',
    ids: idsFor(['forearm']),
    note: [
      '19 muscle types (38 meshes): anterior flexor-pronator and posterior extensor-supinator compartments.',
      '19 tipos musculares (38 malhas): compartimentos anterior (flexor-pronador) e posterior (extensor-supinador) do antebraço.',
    ],
  },
  {
    id: 'hand',
    name: ['Hand', 'Mão'],
    view: 'ant',
    ids: idsFor(['hand']),
    note: [
      '10 muscle types (20 meshes): thenar, hypothenar, adductor pollicis, lumbricals and palmar/dorsal interossei.',
      '10 tipos musculares (20 malhas): tenares, hipotenares, adutor do polegar, lumbricais e interósseos palmares e dorsais.',
    ],
  },
  {
    id: 'hip_thigh',
    name: ['Hip & thigh', 'Quadril e coxa'],
    view: 'ant',
    ids: idsFor(['hip_thigh']),
    note: [
      '25 muscle types (50 meshes): gluteals, deep lateral rotators, iliopsoas, quadriceps, sartorius, medial adductors and hamstrings.',
      '25 tipos musculares (50 malhas): glúteos, rotadores laterais profundos, iliopsoas, quadríceps, sartório, adutores e posteriores da coxa.',
    ],
  },
  {
    id: 'leg',
    name: ['Leg', 'Perna'],
    view: 'ant',
    ids: idsFor(['leg']),
    note: [
      '13 muscle types (26 meshes): anterior, lateral (fibular) and superficial/deep posterior compartments of the leg.',
      '13 tipos musculares (26 malhas): compartimentos anterior, lateral (fibular) e posterior superficial e profundo da perna.',
    ],
  },
  {
    id: 'foot',
    name: ['Foot', 'Pé'],
    view: 'sup',
    ids: idsFor(['foot']),
    note: [
      '13 muscle types (26 meshes): dorsal extensors and all four plantar layers of intrinsic foot muscles.',
      '13 tipos musculares (26 malhas): extensores dorsais e as quatro camadas plantares dos músculos intrínsecos do pé.',
    ],
  },
];
