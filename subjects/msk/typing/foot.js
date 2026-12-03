// Source: standard anatomy. To be checked against the professor's slides.
// SpeedMSK typing · foot: plantar layers and the brevis extensors.
const MPN = ['medial plantar nerve', 'nervo plantar medial'];
const LPN = ['lateral plantar nerve', 'nervo plantar lateral'];
const DFN = ['deep fibular nerve', 'nervo fibular profundo', 'deep peroneal nerve', 'nervo peroneal profundo'];
const CALC = ['calcaneus', 'calcâneo', 'calcaneal tuberosity', 'tuberosidade do calcâneo'];
const n = (en, pt) => [`Innervation of ${en}?`, `Inervação do ${pt}?`];
const o = (en, pt) => [`Origin of ${en}?`, `Origem do ${pt}?`];
const i = (en, pt) => [`Insertion of ${en}?`, `Inserção do ${pt}?`];
const f = (en, pt) => [`Main action of ${en}?`, `Função principal do ${pt}?`];

export default {
  id: 'foot',
  rewards: true,
  title: ['Foot', 'Pé'],
  sets: [
    {
      id: 'layer1-nerves', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones', 'metatarsals'], d3frame: ['tarsal_bones', 'metatarsals'], d3half: 'lo',
      title: ['Plantar layer 1 · innervation', 'Camada plantar 1 · inervação'],
      rule: ['Medial plantar n. = abductor hallucis, flexor digitorum brevis, flexor hallucis brevis and the 1st lumbrical; everything else on the sole is lateral plantar n.',
        'N. plantar medial = abdutor do hálux, flexor curto dos dedos, flexor curto do hálux e 1º lumbrical; todo o resto da planta é do n. plantar lateral.'],
      items: [
        { id: 'ah-n', d3: { focus: ['abductor_hallucis'], view: 'inf', frame: ['abductor_hallucis','tarsal_bones','metatarsals'], glass: .15 }, q: n('abductor hallucis', 'abdutor do hálux'), a: [MPN] },
        { id: 'fdb-n', d3: { focus: ['flexor_digitorum_brevis'], view: 'inf', frame: ['flexor_digitorum_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: n('flexor digitorum brevis', 'flexor curto dos dedos'), a: [MPN] },
        { id: 'fhb-n', d3: { focus: ['flexor_hallucis_brevis'], view: 'inf', frame: ['flexor_hallucis_brevis','metatarsals'], glass: .15 }, q: n('flexor hallucis brevis', 'flexor curto do hálux'), a: [MPN] },
        { id: 'adqm-n', d3: { focus: ['abductor_digiti_minimi_of_foot','quadratus_plantae_muscle'], view: 'inf', frame: ['abductor_digiti_minimi_of_foot','quadratus_plantae_muscle','tarsal_bones','metatarsals'], glass: .15 }, q: ['Innervation of abductor digiti minimi and quadratus plantae?', 'Inervação do abdutor do dedo mínimo e do quadrado plantar?'], a: [LPN] },
        { id: 'lumb-n', d3: { focus: ['lumbrical_muscles_of_foot'], view: 'inf', frame: ['lumbrical_muscles_of_foot','metatarsals'], glass: .15 }, q: ['Innervation of the lumbricals?', 'Inervação dos lumbricais?'], a: [['medial plantar nerve (1st)', 'nervo plantar medial (1º)', 'medial plantar nerve', 'nervo plantar medial'], ['lateral plantar nerve (2nd-4th)', 'nervo plantar lateral (2º-4º)', 'lateral plantar nerve', 'nervo plantar lateral']] },
        { id: 'mpn-m', d3: { focus: ['abductor_hallucis','flexor_digitorum_brevis','flexor_hallucis_brevis','lumbrical_muscles_of_foot'], view: 'inf', frame: ['abductor_hallucis','flexor_digitorum_brevis','flexor_hallucis_brevis','lumbrical_muscles_of_foot','metatarsals'], glass: .15 }, q: ['Which muscles does the medial plantar nerve supply (4)?', 'Quais músculos o nervo plantar medial inerva (4)?'], a: [['abductor hallucis', 'abdutor do hálux'], ['flexor digitorum brevis', 'flexor curto dos dedos'], ['flexor hallucis brevis', 'flexor curto do hálux'], ['first lumbrical', 'primeiro lumbrical']] },
      ],
    },
    {
      id: 'layer1-oi', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones', 'metatarsals'], d3frame: ['tarsal_bones', 'metatarsals'], d3half: 'lo',
      title: ['Plantar layer 1 · origin and insertion', 'Camada plantar 1 · origem e inserção'],
      rule: ['The first layer sends three bellies from the calcaneal tuberosity — abductor hallucis medially, flexor digitorum brevis in the middle, abductor digiti minimi laterally.',
        'A primeira camada manda três ventres da tuberosidade do calcâneo — abdutor do hálux medialmente, flexor curto dos dedos no meio, abdutor do dedo mínimo lateralmente.'],
      items: [
        { id: 'ah-o', d3: { focus: ['abductor_hallucis'], view: 'inf', frame: ['abductor_hallucis','tarsal_bones','metatarsals'], glass: .15 }, q: o('abductor hallucis', 'abdutor do hálux'), a: [CALC, ['medial process of calcaneal tuberosity', 'processo medial da tuberosidade do calcâneo']] },
        { id: 'ah-i', d3: { focus: ['abductor_hallucis'], view: 'inf', frame: ['abductor_hallucis','tarsal_bones','metatarsals'], glass: .15 }, q: i('abductor hallucis', 'abdutor do hálux'), a: [['base of proximal phalanx of great toe', 'base da falange proximal do hálux'], ['medial sesamoid', 'sesamoide medial']] },
        { id: 'fdb-o', d3: { focus: ['flexor_digitorum_brevis'], view: 'inf', frame: ['flexor_digitorum_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: o('flexor digitorum brevis', 'flexor curto dos dedos'), a: [CALC] },
        { id: 'fdb-i', d3: { focus: ['flexor_digitorum_brevis'], view: 'inf', frame: ['flexor_digitorum_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: i('flexor digitorum brevis', 'flexor curto dos dedos'), a: [['middle phalanges of toes 2 to 5', 'falanges médias dos dedos 2 a 5']] },
        { id: 'adqm-o', d3: { focus: ['abductor_digiti_minimi_of_foot','quadratus_plantae_muscle'], view: 'inf', frame: ['abductor_digiti_minimi_of_foot','quadratus_plantae_muscle','tarsal_bones','metatarsals'], glass: .15 }, q: o('abductor digiti minimi', 'abdutor do dedo mínimo'), a: [CALC] },
        { id: 'adqm-i', d3: { focus: ['abductor_digiti_minimi_of_foot','quadratus_plantae_muscle'], view: 'inf', frame: ['abductor_digiti_minimi_of_foot','quadratus_plantae_muscle','tarsal_bones','metatarsals'], glass: .15 }, q: i('abductor digiti minimi', 'abdutor do dedo mínimo'), a: [['base of proximal phalanx of fifth toe', 'base da falange proximal do quinto dedo']] },
        { id: 'qp-o', d3: { focus: ['quadratus_plantae_muscle'], view: 'inf', frame: ['quadratus_plantae_muscle','tarsal_bones'], glass: .15 }, q: o('quadratus plantae', 'quadrado plantar'), a: [CALC] },
        { id: 'qp-i', d3: { focus: ['quadratus_plantae_muscle'], view: 'inf', frame: ['quadratus_plantae_muscle','tarsal_bones'], glass: .15 }, q: i('quadratus plantae', 'quadrado plantar'), a: [['tendon of flexor digitorum longus', 'tendão do flexor longo dos dedos']] },
      ],
    },
    {
      id: 'layer2-3', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones', 'metatarsals'], d3frame: ['tarsal_bones', 'metatarsals', 'toe_phalanges'], d3half: 'lo',
      title: ['Plantar layers 2–3 · lumbricals and flexor hallucis brevis', 'Camadas plantares 2–3 · lumbricais e flexor curto do hálux'],
      rule: ['Lumbricals arise from the FDL tendons, flex the MTP joints and extend the interphalangeal joints of the toes. Flexor hallucis brevis splits into two bellies around the flexor hallucis longus tendon, each with its own sesamoid.',
        'Os lumbricais nascem dos tendões do FDL, fletem as articulações MTF e estendem as interfalângicas dos dedos. O flexor curto do hálux divide-se em dois ventres em torno do tendão do flexor longo do hálux, cada um com seu sesamoide.'],
      items: [
        { id: 'lumb-o', d3: { focus: ['lumbrical_muscles_of_foot'], view: 'inf', frame: ['lumbrical_muscles_of_foot','metatarsals'], glass: .15 }, q: o('lumbricals', 'lumbricais'), a: [['tendons of flexor digitorum longus', 'tendões do flexor longo dos dedos']] },
        { id: 'lumb-i', d3: { focus: ['lumbrical_muscles_of_foot'], view: 'inf', frame: ['lumbrical_muscles_of_foot','metatarsals'], glass: .15 }, q: i('lumbricals', 'lumbricais'), a: [['dorsal expansions of toes 2 to 5', 'expansões dorsais dos dedos 2 a 5'], ['proximal phalanges of toes 2 to 5', 'falanges proximais dos dedos 2 a 5']] },
        { id: 'lumb-f', d3: { focus: ['lumbrical_muscles_of_foot'], view: 'inf', frame: ['lumbrical_muscles_of_foot','metatarsals'], glass: .15 }, q: f('lumbricals', 'lumbricais'), a: [['flex the metatarsophalangeal joints', 'flexionam as articulações metatarsofalângicas'], ['extend the interphalangeal joints', 'estendem as articulações interfalângicas']] },
        { id: 'fhb-o', d3: { focus: ['flexor_hallucis_brevis'], view: 'inf', frame: ['flexor_hallucis_brevis','metatarsals'], glass: .15 }, q: o('flexor hallucis brevis', 'flexor curto do hálux'), a: [['plantar surface of cuboid', 'face plantar do cuboide'], ['lateral cuneiform', 'cuneiforme lateral']] },
        { id: 'fhb-i', d3: { focus: ['flexor_hallucis_brevis'], view: 'inf', frame: ['flexor_hallucis_brevis','metatarsals'], glass: .15 }, q: i('flexor hallucis brevis', 'flexor curto do hálux'), a: [['proximal phalanx of great toe', 'falange proximal do hálux'], ['medial and lateral sesamoids', 'sesamoides medial e lateral']] },
      ],
    },
    {
      id: 'layer4', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones', 'metatarsals'], d3frame: ['metatarsals', 'toe_phalanges', 'tarsal_bones'], d3half: 'lo',
      title: ['Plantar layer 4 · adductor hallucis and interossei', 'Camada plantar 4 · adutor do hálux e interósseos'],
      rule: ['The deepest layer crosses the metatarsals in a transverse head (adductor hallucis) and in the interosseous spaces. The interossei are plantar flexors of the MTP joints that also move the toes relative to the axis of the second toe: dorsal interossei abduct, plantar interossei adduct.',
        'A camada profunda cruza os metatarsais por um ventre transverso (adutor do hálux) e pelos espaços interósseos. Os interósseos fletem as articulações MTF e também movem os dedos em relação ao eixo do segundo dedo: os dorsais abduzem, os plantares aduzem.'],
      items: [
        { id: 'adh-o', d3: { focus: ['adductor_hallucis'], view: 'inf', frame: ['adductor_hallucis','metatarsals'], glass: .15 }, q: o('adductor hallucis', 'adutor do hálux'), a: [['bases of metatarsals 2 to 4', 'bases dos metatarsais 2 a 4', 'metatarsal bases', 'bases dos metatarsais', 'oblique head', 'cabeça oblíqua', 'cabeca obliqua'], ['metatarsophalangeal joint capsules', 'cápsulas metatarsofalângicas', 'capsulas metatarsofalangicas', 'MTP capsules', 'deep transverse metatarsal ligament', 'transverse head', 'cabeça transversa', 'cabeca transversa']] },
        { id: 'adh-i', d3: { focus: ['adductor_hallucis'], view: 'inf', frame: ['adductor_hallucis','metatarsals'], glass: .15 }, q: i('adductor hallucis', 'adutor do hálux'), a: [['proximal phalanx of great toe', 'falange proximal do hálux'], ['lateral sesamoid', 'sesamoide lateral']] },
        { id: 'adh-n', d3: { focus: ['adductor_hallucis'], view: 'inf', frame: ['adductor_hallucis','metatarsals'], glass: .15 }, q: n('adductor hallucis', 'adutor do hálux'), a: [LPN] },
        { id: 'int-o', d3: { focus: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot'], view: 'inf', frame: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot','metatarsals'], glass: .15 }, q: o('interossei', 'interósseos'), a: [['metatarsal shafts', 'diáfises metatarsais']] },
        { id: 'int-i', d3: { focus: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot'], view: 'inf', frame: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot','metatarsals'], glass: .15 }, q: i('interossei', 'interósseos'), a: [['proximal phalanges and dorsal expansions', 'falanges proximais e expansões dorsais']] },
        { id: 'int-f', d3: { focus: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot'], view: 'inf', frame: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot','metatarsals'], glass: .15 }, q: ['Main action of the plantar interossei vs dorsal interossei?', 'Função principal dos interósseos plantares vs dorsais?'], a: [['plantar interossei adduct', 'interósseos plantares aduzem'], ['dorsal interossei abduct', 'interósseos dorsais abduzem'], ['flex the metatarsophalangeal joints', 'flexionam as articulações metatarsofalângicas']] },
        { id: 'int-n', d3: { focus: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot'], view: 'inf', frame: ['plantar_interossei_muscles','dorsal_interossei_muscles_of_foot','metatarsals'], glass: .15 }, q: n('interossei', 'interósseos'), a: [LPN] },
      ],
    },
    {
      id: 'dorsum', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones'], d3frame: ['tarsal_bones', 'metatarsals'], d3half: 'lo',
      title: ['Dorsum · extensor digitorum brevis', 'Dorso · extensor curto dos dedos'],
      rule: ['The dorsum has one intrinsic muscle mass, extensor digitorum brevis, whose medial belly is extensor hallucis brevis; both are supplied by the deep fibular nerve.',
        'O dorso tem uma única massa muscular intrínseca, o extensor curto dos dedos, cujo ventre medial é o extensor curto do hálux; ambos são inervados pelo nervo fibular profundo.'],
      items: [
        { id: 'edb-o', d3: { focus: ['extensor_digitorum_brevis','extensor_hallucis_brevis'], view: 'sup', frame: ['extensor_digitorum_brevis','extensor_hallucis_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: o('extensor digitorum brevis', 'extensor curto dos dedos'), a: [['dorsal calcaneus', 'calcâneo dorsal'], ['inferior extensor retinaculum', 'retináculo extensor inferior']] },
        { id: 'edb-i', d3: { focus: ['extensor_digitorum_brevis','extensor_hallucis_brevis'], view: 'sup', frame: ['extensor_digitorum_brevis','extensor_hallucis_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: i('extensor digitorum brevis', 'extensor curto dos dedos'), a: [['dorsal aponeurosis of toes 2 to 4', 'aponeurose dorsal dos dedos 2 a 4'], ['base of proximal phalanx of great toe', 'base da falange proximal do hálux']] },
        { id: 'edb-n', d3: { focus: ['extensor_digitorum_brevis','extensor_hallucis_brevis'], view: 'sup', frame: ['extensor_digitorum_brevis','extensor_hallucis_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: n('extensor digitorum brevis', 'extensor curto dos dedos'), a: [DFN] },
        { id: 'edb-f', d3: { focus: ['extensor_digitorum_brevis','extensor_hallucis_brevis'], view: 'sup', frame: ['extensor_digitorum_brevis','extensor_hallucis_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: f('extensor digitorum brevis', 'extensor curto dos dedos'), a: [['extends toes 2 to 4', 'estende os dedos 2 a 4'], ['extends the great toe', 'estende o hálux']] },
        { id: 'dfn-m', d3: { focus: ['extensor_digitorum_brevis','extensor_hallucis_brevis'], view: 'sup', frame: ['extensor_digitorum_brevis','extensor_hallucis_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: ['Which foot muscles does the deep fibular nerve supply?', 'Quais músculos do pé o nervo fibular profundo inerva?'], a: [['extensor digitorum brevis', 'extensor curto dos dedos'], ['extensor hallucis brevis', 'extensor curto do hálux']] },
      ],
    },
    {
      id: 'arches', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges'], d3anchor: ['tarsal_bones'], d3frame: ['tarsal_bones', 'metatarsals'], d3half: 'lo',
      title: ['Plantar muscles · action', 'Músculos plantares · função'],
      rule: ['Plantar intrinsics flex the toes at the MTP joints and steady the arches; the abductors pull the toes away from the second toe.',
        'Os intrínsecos plantares fletem os dedos nas articulações MTF e estabilizam os arcos; os abdutores afastam os dedos do segundo dedo.'],
      items: [
        { id: 'ah-f', d3: { focus: ['abductor_hallucis'], view: 'inf', frame: ['abductor_hallucis','tarsal_bones','metatarsals'], glass: .15 }, q: f('abductor hallucis', 'abdutor do hálux'), a: [['abducts the great toe', 'abduz o hálux'], ['flexes the great toe', 'flexiona o hálux']] },
        { id: 'fdb-f', d3: { focus: ['flexor_digitorum_brevis'], view: 'inf', frame: ['flexor_digitorum_brevis','tarsal_bones','metatarsals'], glass: .15 }, q: f('flexor digitorum brevis', 'flexor curto dos dedos'), a: [['flexes toes 2 to 5', 'flexiona os dedos 2 a 5']] },
        { id: 'qp-f', d3: { focus: ['quadratus_plantae_muscle'], view: 'inf', frame: ['quadratus_plantae_muscle','tarsal_bones'], glass: .15 }, q: f('quadratus plantae', 'quadrado plantar'), a: [['straightens the pull of FDL', 'corrige a tração do FDL'], ['assists toe flexion', 'auxilia a flexão dos dedos']] },
        { id: 'adh-f', d3: { focus: ['adductor_hallucis'], view: 'inf', frame: ['adductor_hallucis','metatarsals'], glass: .15 }, q: f('adductor hallucis', 'adutor do hálux'), a: [['adducts the great toe', 'aduz o hálux'], ['flexes the great toe', 'flexiona o hálux']] },
        { id: 'pf-all', d3: { focus: ['plantar_aponeurosis','flexor_digitorum_brevis','abductor_hallucis'], view: 'inf', frame: ['plantar_aponeurosis','flexor_digitorum_brevis','abductor_hallucis','tarsal_bones','metatarsals'], glass: .15 }, q: ['Which muscles hold the longitudinal arch?', 'Quais músculos sustentam o arco longitudinal?'], a: [['tibialis posterior', 'tibial posterior'], ['flexor hallucis longus', 'flexor longo do hálux'], ['flexor digitorum longus', 'flexor longo dos dedos'], ['abductor hallucis', 'abdutor do hálux']] },
      ],
    },
    {
      id: 'by-landmark', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones', 'metatarsals'], d3frame: ['tarsal_bones', 'metatarsals'], d3half: 'lo',
      title: ['Foot · by landmark', 'Pé · por ponto ósseo'],
      items: [
        { id: 'lm-o-calcaneal-tuberosity', info: ['abductor hallucis: medial process; flexor digitorum brevis, abductor digiti minimi, quadratus plantae: calcaneal tuberosity.', 'abdutor do hálux: processo medial; flexor curto dos dedos, abdutor do dedo mínimo, quadrado plantar: tuberosidade do calcâneo.'], d3: { focus: ['abductor_hallucis', 'flexor_digitorum_brevis', 'abductor_digiti_minimi_of_foot', 'quadratus_plantae_muscle'], view: 'inf', frame: ['abductor_hallucis', 'tarsal_bones', 'metatarsals'], glass: .12 }, q: ['Which foot muscles originate from the calcaneal tuberosity (plantar calcaneus)?', 'Quais músculos do pé se originam na tuberosidade do calcâneo (calcâneo plantar)?'], a: [['abductor hallucis', 'abdutor do hálux', 'abdutor do halux'], ['flexor digitorum brevis', 'flexor curto dos dedos', 'FDB'], ['abductor digiti minimi', 'abdutor do dedo mínimo', 'abdutor do dedo minimo'], ['quadratus plantae', 'quadrado plantar']] },
        { id: 'lm-o-dorsal-calcaneus', d3: { focus: ['extensor_digitorum_brevis', 'extensor_hallucis_brevis'], view: 'sup', frame: ['extensor_digitorum_brevis', 'extensor_hallucis_brevis', 'tarsal_bones', 'metatarsals'], glass: .12 }, q: ['Which foot muscle originates from the dorsal calcaneus?', 'Qual músculo do pé se origina no calcâneo dorsal?'], a: [['extensor digitorum brevis', 'extensor curto dos dedos', 'EDB', 'extensor hallucis brevis', 'extensor curto do hálux', 'extensor curto do halux', 'EHB']] },
        { id: 'lm-i-great-toe-proximal-phalanx', info: ['abductor hallucis: medial base; flexor hallucis brevis: both sides; adductor hallucis: lateral base; extensor digitorum brevis: dorsal base.', 'abdutor do hálux: base medial; flexor curto do hálux: ambos os lados; adutor do hálux: base lateral; extensor curto dos dedos: base dorsal.'], d3: { focus: ['abductor_hallucis', 'flexor_hallucis_brevis', 'adductor_hallucis', 'extensor_digitorum_brevis', 'extensor_hallucis_brevis'], view: 'inf', frame: ['abductor_hallucis', 'tarsal_bones', 'metatarsals'], glass: .12 }, q: ['Which foot muscles insert on the proximal phalanx of the great toe?', 'Quais músculos do pé se inserem na falange proximal do hálux?'], a: [['abductor hallucis', 'abdutor do hálux', 'abdutor do halux'], ['flexor hallucis brevis', 'flexor curto do hálux', 'flexor curto do halux', 'FHB'], ['adductor hallucis', 'adutor do hálux', 'adutor do halux'], ['extensor digitorum brevis', 'extensor curto dos dedos', 'EDB', 'extensor hallucis brevis', 'extensor curto do hálux', 'extensor curto do halux', 'EHB']] },
        { id: 'lm-i-medial-sesamoid', d3: { focus: ['abductor_hallucis', 'flexor_hallucis_brevis'], view: 'inf', frame: ['abductor_hallucis', 'tarsal_bones', 'metatarsals'], glass: .12 }, q: ['Which foot muscles insert on the medial sesamoid of the great toe?', 'Quais músculos do pé se inserem no sesamoide medial do hálux?'], a: [['abductor hallucis', 'abdutor do hálux', 'abdutor do halux'], ['flexor hallucis brevis', 'flexor curto do hálux', 'flexor curto do halux', 'FHB']] },
        { id: 'lm-i-lateral-sesamoid', d3: { focus: ['flexor_hallucis_brevis', 'adductor_hallucis'], view: 'inf', frame: ['flexor_hallucis_brevis', 'metatarsals'], glass: .12 }, q: ['Which foot muscles insert on the lateral sesamoid of the great toe?', 'Quais músculos do pé se inserem no sesamoide lateral do hálux?'], a: [['flexor hallucis brevis', 'flexor curto do hálux', 'flexor curto do halux', 'FHB'], ['adductor hallucis', 'adutor do hálux', 'adutor do halux']] },
        { id: 'lm-i-fifth-toe-proximal-phalanx', d3: { focus: ['abductor_digiti_minimi_of_foot', 'flexor_digiti_minimi_of_foot'], view: 'inf', frame: ['abductor_digiti_minimi_of_foot', 'tarsal_bones', 'metatarsals'], glass: .12 }, q: ['Which foot muscles insert on the base of the proximal phalanx of the fifth toe?', 'Quais músculos do pé se inserem na base da falange proximal do quinto dedo?'], a: [['abductor digiti minimi', 'abdutor do dedo mínimo', 'abdutor do dedo minimo'], ['flexor digiti minimi brevis', 'flexor curto do dedo mínimo', 'flexor curto do dedo minimo']] },
      ],
    },
    {
      id: 'by-nerve', d3ctx: ['tarsal_bones', 'metatarsals', 'toe_phalanges', 'tibia', 'fibula'], d3anchor: ['tarsal_bones', 'metatarsals'], d3frame: ['tarsal_bones', 'metatarsals'], d3half: 'lo',
      title: ['Foot · by nerve', 'Pé · por nervo'],
      items: [
        { id: 'nv-lateral-plantar-nerve', info: ['Supplies the 2nd–4th lumbricals (1st lumbrical is medial plantar nerve).', 'Inerva os 2º–4º lumbricais (o 1º lumbrical é do nervo plantar medial).'], d3: { focus: ['abductor_digiti_minimi_of_foot', 'flexor_digiti_minimi_of_foot', 'quadratus_plantae_muscle', 'lumbrical_muscles_of_foot', 'adductor_hallucis', 'plantar_interossei_muscles', 'dorsal_interossei_muscles_of_foot'], view: 'inf', frame: ['abductor_digiti_minimi_of_foot', 'quadratus_plantae_muscle', 'tarsal_bones', 'metatarsals'], glass: .12 }, q: ['Which foot muscles does the lateral plantar nerve supply?', 'Quais músculos do pé o nervo plantar lateral inerva?'], a: [['abductor digiti minimi', 'abdutor do dedo mínimo', 'abdutor do dedo minimo'], ['flexor digiti minimi brevis', 'flexor curto do dedo mínimo', 'flexor curto do dedo minimo'], ['quadratus plantae', 'quadrado plantar'], ['lumbricals', 'lumbricais', 'lateral three lumbricals', 'três lumbricais laterais', 'tres lumbricais laterais'], ['adductor hallucis', 'adutor do hálux', 'adutor do halux'], ['interossei', 'interósseos', 'interosseos']] },
      ],
    },
  ],
};
