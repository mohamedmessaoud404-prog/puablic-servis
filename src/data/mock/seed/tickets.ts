import { faker } from '@faker-js/faker';
import { CATEGORIES, DEFAULT_RULES } from '@/domain/constants';
import { computeDeadlineAt } from '@/domain/deadline';
import { evaluateEscalations } from '@/domain/escalation';
import type {
  Activity,
  Area,
  CategoryId,
  CitizenReport,
  I18nText,
  PlatformRules,
  Service,
  Ticket,
  TicketFlagReason,
  TicketStatus,
  Urgency,
  User,
} from '@/domain/types';
import { PHOTO_ASSETS, photoForCategory } from '../photos';
import { DEMO_USER_IDS } from './users';

export const DEMO_TICKET_IDS = {
  POTHOLE: 'ticket-demo-pothole',
  CABLE: 'ticket-demo-cable',
  LEAK: 'ticket-demo-leak',
  WASTE: 'ticket-demo-waste',
} as const;

type TemplateItem = {
  title: I18nText;
  summary: I18nText;
  urgencyReason: I18nText;
  citizenTexts: string[];
  addresses: string[];
};

const CATEGORY_TEMPLATES: Record<CategoryId, TemplateItem[]> = {
  roads: [
    {
      title: {
        fr: 'Nid-de-poule profond sur la chaussée',
        ar: 'حفرة عميقة في وسط الطريق',
      },
      summary: {
        fr: 'Dégradation importante de l’enrobé créant un danger pour les véhicules et les deux-roues.',
        ar: 'تدهور كبير في طبقة الإسفلت يشكّل خطراً على السيارات والدراجات.',
      },
      urgencyReason: {
        fr: 'Axe routier fréquenté à proximité d’un arrêt de transport.',
        ar: 'محور مروري مزدحم بالقرب من محطة النقل.',
      },
      citizenTexts: [
        'kayen trou kbir f la route ta3 la gare, dja3 tomobil',
        'حفرة كبيرة في الطريق الرئيسي قرب المحطة تسبب حوادث',
        'Chaussée éventrée depuis les dernières pluies, danger la nuit.',
      ],
      addresses: ['Rue de la Gare', 'Boulevard Colonel Amirouche', 'Route Nationale 12'],
    },
    {
      title: {
        fr: 'Affaissement de trottoir devant commerce',
        ar: 'انهيار الرصيف أمام المحلات التجارية',
      },
      summary: {
        fr: 'Bordure et dallage affaissés gênant le passage des piétons.',
        ar: 'هبوط في حافة الرصيف يعيق حركة الراجلين.',
      },
      urgencyReason: {
        fr: 'Passage piéton étroit mais sans blocage total de la voie.',
        ar: 'ممر راجلين متضرر دون قطع كلي للطريق.',
      },
      citizenTexts: [
        'trottoir mhewed kamel, nas yemchou f triq',
        'الرصيف منهار تماماً والناس تمشي في الطريق',
      ],
      addresses: ['Avenue du 1er Novembre', 'Cité des Oliviers'],
    },
  ],
  water: [
    {
      title: {
        fr: 'Fuite importante sur conduite d’eau potable',
        ar: 'تسرب كبير في قناة المياه الصالحة للشرب',
      },
      summary: {
        fr: 'Écoulement continu d’eau propre provenant d’une canalisation fissurée sous la chaussée.',
        ar: 'تدفق مستمر للمياه الصالحة للشرب من أنبوب متشقق تحت الطريق.',
      },
      urgencyReason: {
        fr: 'Gaspillage important de ressource et baisse de pression dans le quartier.',
        ar: 'هدر كبير للمياه وانخفاض الضغط في الحي.',
      },
      citizenTexts: [
        'el ma rah ysil bla hbas men sbah, rahou daye3',
        'تسرب ماء كبير منذ أيام دون تدخل والضغط ضعيف في المنازل',
        'Fuite continue sur la conduite principale, eau gaspillée.',
      ],
      addresses: ['Rue des Frères Bouaziz', 'Quartier Tissirth', 'Centre-ville'],
    },
  ],
  sewage: [
    {
      title: {
        fr: 'Regard d’égout bouché et débordement',
        ar: 'انسداد بالوعة الصرف الصحي وفيضان المياه',
      },
      summary: {
        fr: 'Refoulement d’eaux usées sur la voie publique avec odeurs incommodantes.',
        ar: 'طفح مياه الصرف الصحي في الطريق العمومي مع روائح كريهة.',
      },
      urgencyReason: {
        fr: 'Risque sanitaire immédiat à proximité d’habitations.',
        ar: 'خطر صحي مباشر بالقرب من السكنات.',
      },
      citizenTexts: [
        'les égouts rahom yfidou qodam darna, riḥa la tatak',
        'فيضان مجاري الصرف الصحي أمام العمارات',
      ],
      addresses: ['Cité 200 Logements', 'Rue Abane Ramdane'],
    },
  ],
  lighting: [
    {
      title: {
        fr: 'Poteau d’éclairage public endommagé / hors service',
        ar: 'عمود إنارة عمومية معطل ومتضرر',
      },
      summary: {
        fr: 'Luminaire cassé et tronçon de rue plongé dans l’obscurité dès la tombée du jour.',
        ar: 'مصباح مكسور وشارع مظلم تماماً بعد غروب الشمس.',
      },
      urgencyReason: {
        fr: 'Sécurité des piétons réduite en soirée.',
        ar: 'انعدام الرؤية وسلامة الراجلين مساءً.',
      },
      citizenTexts: [
        'makach triçiti f l’éclairage ta3 lhouma men chhar',
        'الإنارة العمومية معطلة في الحي منذ أسابيع',
      ],
      addresses: ['Lotissement Sud', 'Rue des Martyrs'],
    },
  ],
  waste: [
    {
      title: {
        fr: 'Dépôt sauvage et bacs à ordures débordants',
        ar: 'تراكم النفايات وامتلاء الحاويات عن آخرها',
      },
      summary: {
        fr: 'Accumulation de sacs d’ordures ménagères autour des conteneurs non collectés.',
        ar: 'تراكم أكياس القمامة حول الحاويات غير المفرغة.',
      },
      urgencyReason: {
        fr: 'Prolifération d’insectes et gêne olfactive en zone résidentielle.',
        ar: 'تكاثر الحشرات والروائح في منطقة سكنية.',
      },
      citizenTexts: [
        'zbala tlamet bzf, el camion ma djach had semaine',
        'تراكم كبير للنفايات في زاوية الشارع منذ أسبوع',
      ],
      addresses: ['Entrée du Village', 'Place du Marché'],
    },
  ],
  public_spaces: [
    {
      title: {
        fr: 'Bancs et clôture dégradés au jardin public',
        ar: 'تلف المقاعد والسياج في الحديقة العمومية',
      },
      summary: {
        fr: 'Éléments métalliques descellés dans un espace fréquenté par les familles.',
        ar: 'أجزاء معدنية مفككة في فضاء ترتاده العائلات.',
      },
      urgencyReason: {
        fr: 'Entretien préventif recommandé.',
        ar: 'يوصى بالصيانة الوقائية.',
      },
      citizenTexts: [
        'jardin public mkeser w krasa mkasrin',
        'تخريب بعض المقاعد في الحديقة',
      ],
      addresses: ['Square Central', 'Jardin Municipal'],
    },
  ],
  other: [
    {
      title: {
        fr: 'Signalisation verticale arrachée au carrefour',
        ar: 'لوحة مرور منزوعة عند المفترق',
      },
      summary: {
        fr: 'Panneau de priorité manquant nécessitant réorientation vers les services techniques.',
        ar: 'إشارة أولوية مفقودة تتطلب توجيهاً للمصالح التقنية.',
      },
      urgencyReason: {
        fr: 'Triage manuel nécessaire pour affectation.',
        ar: 'توجيه يدوي مطلوب.',
      },
      citizenTexts: [
        'plaque ta3 stop tahet f carrefour',
        'سقوط لوحة إشارة المرور عند مفترق الطرق',
      ],
      addresses: ['Carrefour Nord', 'Rond-point Est'],
    },
  ],
};

function addHoursIso(baseIso: string, hours: number): string {
  return new Date(Date.parse(baseIso) + hours * 3600 * 1000).toISOString();
}

function addDaysIso(baseIso: string, days: number): string {
  return addHoursIso(baseIso, days * 24);
}

export function buildSeedTickets(params: {
  seed: number;
  nowIso: string;
  areas: Area[];
  services: Service[];
  users: User[];
  rules?: PlatformRules;
}): {
  tickets: Ticket[];
  reports: CitizenReport[];
  activities: Activity[];
} {
  faker.seed(params.seed);
  const rules = params.rules ?? DEFAULT_RULES;
  const communes = params.areas.filter((a) => a.level === 'commune');
  const tickets: Ticket[] = [];
  const reports: CitizenReport[] = [];
  const activities: Activity[] = [];

  const serviceByCommuneAndType = new Map<string, Service>();
  for (const s of params.services) {
    serviceByCommuneAndType.set(`${s.communeId}:${s.type}`, s);
  }

  const agentsByService = new Map<string, User[]>();
  for (const u of params.users) {
    if (u.serviceId && (u.role === 'service_agent' || u.role === 'service_manager')) {
      const list = agentsByService.get(u.serviceId) ?? [];
      list.push(u);
      agentsByService.set(u.serviceId, list);
    }
  }

  // 1) Handwritten DEMO_POTHOLE: 3 reports over 2 days, assigned to Karim B., deadline in 2 days
  {
    const createdAt = addDaysIso(params.nowIso, -2);
    const deadlineAt = addDaysIso(params.nowIso, 2);
    const tId = DEMO_TICKET_IDS.POTHOLE;
    tickets.push({
      id: tId,
      number: 'TZO-2026-00001',
      ai: {
        title: {
          fr: 'Nid-de-poule profond près de la gare routière d’Azazga',
          ar: 'حفرة عميقة قرب المحطة البرية بعزازقة',
        },
        summary: {
          fr: 'Chaussée effondrée sur environ 1,2 m de diamètre face à la gare routière, provoquant des coups de frein brusques.',
          ar: 'انهيار في طبقة الطريق بقطر 1.2 متر تقريباً أمام المحطة البرية، مما يشكل خطراً على حركة المرور.',
        },
        category: 'roads',
        urgency: 'medium',
        urgencyReason: {
          fr: 'Axe urbain fréquenté, impact modéré tant que la visibilité reste bonne.',
          ar: 'طريق حضري مزدحم، أثر متوسط مع وضوح الرؤية نهاراً.',
        },
        confidence: 'high',
      },
      category: 'roads',
      urgency: 'medium',
      status: 'assigned',
      location: { lat: 36.7458, lng: 4.3729, address: 'Avenue de la Gare, Azazga' },
      communeId: 'commune-azazga',
      serviceId: 'srv-azazga-roads',
      assigneeId: DEMO_USER_IDS.KARIM,
      createdAt,
      lastReportAt: addHoursIso(params.nowIso, -4),
      reportCount: 3,
      deadlineAt,
      escalationLevel: 'service',
      resolvedAt: null,
      closedAt: null,
      proofPhotoUrl: null,
      rejectionReason: null,
      flagged: null,
    });

    const potholeReports = [
      {
        at: createdAt,
        alias: 'Citoyen #4102',
        text: 'kayen trou kbir f la route ta3 la gare, dja3 tomobil',
        photoUrls: [PHOTO_ASSETS.pothole],
      },
      {
        at: addDaysIso(params.nowIso, -1),
        alias: 'Citoyen #4821',
        text: 'حفرة خطيرة أمام المحطة البرية، تجمعت فيها مياه الأمطار',
        photoUrls: [PHOTO_ASSETS.pothole],
      },
      {
        at: addHoursIso(params.nowIso, -4),
        alias: 'Citoyen #5190',
        text: 'Toujours le même nid-de-poule en face de la gare, ma voiture a tapé dedans ce matin.',
        photoUrls: [],
      },
    ];

    potholeReports.forEach((r, idx) => {
      reports.push({
        id: `rep-demo-pothole-${idx + 1}`,
        ticketId: tId,
        citizenAlias: r.alias,
        createdAt: r.at,
        text: r.text,
        photoUrls: r.photoUrls,
        location: { lat: 36.7458 + idx * 0.0001, lng: 4.3729 - idx * 0.0001 },
      });
      activities.push({
        id: `act-demo-pothole-rep-${idx + 1}`,
        ticketId: tId,
        type: 'report_added',
        at: r.at,
        actorId: 'citizen',
        payload: { alias: r.alias, merged: idx > 0 },
        visibility: 'public',
      });
    });

    activities.push(
      {
        id: 'act-demo-pothole-ai',
        ticketId: tId,
        type: 'ai_analyzed',
        at: addHoursIso(createdAt, 0.05),
        actorId: 'ai',
        payload: { category: 'roads', urgency: 'medium', confidence: 'high' },
        visibility: 'internal',
      },
      {
        id: 'act-demo-pothole-assign',
        ticketId: tId,
        type: 'assigned',
        at: addHoursIso(createdAt, 3),
        actorId: DEMO_USER_IDS.NADIA,
        payload: { assigneeId: DEMO_USER_IDS.KARIM },
        visibility: 'public',
      }
    );
  }

  // 2) Handwritten DEMO_CABLE: Exposed electric cable near a school, Critical, new, deadline in 20h
  {
    const createdAt = addHoursIso(params.nowIso, -4);
    const deadlineAt = addHoursIso(params.nowIso, 20);
    const tId = DEMO_TICKET_IDS.CABLE;
    tickets.push({
      id: tId,
      number: 'TZO-2026-00002',
      ai: {
        title: {
          fr: 'Câble électrique dénudé près de l’école primaire',
          ar: 'كابل كهربائي مكشوف قرب المدرسة الابتدائية',
        },
        summary: {
          fr: 'Boîtier de candélabre arraché laissant des conducteurs sous tension accessibles sur le trottoir devant une école.',
          ar: 'علبة عمود إنارة مفتوحة مع أسلاك كهربائية مكشوفة في متناول التلاميذ أمام المدرسة الابتدائية.',
        },
        category: 'lighting',
        urgency: 'critical',
        urgencyReason: {
          fr: 'Danger d’électrocution immédiat à proximité directe d’élèves.',
          ar: 'خطر صعق كهربائي فوري بالقرب من التلاميذ.',
        },
        confidence: 'high',
      },
      category: 'lighting',
      urgency: 'critical',
      status: 'new',
      location: { lat: 36.7431, lng: 4.3692, address: 'Rue de l’École Primaire, Azazga' },
      communeId: 'commune-azazga',
      serviceId: 'srv-azazga-lighting',
      assigneeId: null,
      createdAt,
      lastReportAt: createdAt,
      reportCount: 1,
      deadlineAt,
      escalationLevel: 'service',
      resolvedAt: null,
      closedAt: null,
      proofPhotoUrl: null,
      rejectionReason: null,
      flagged: null,
    });

    reports.push({
      id: 'rep-demo-cable-1',
      ticketId: tId,
      citizenAlias: 'Citoyen #6014',
      createdAt,
      text: 'خطر كبير! خيوط التريسيتي عريانين قدام المدرسة الابتدائية، الأولاد يمرون من هنا',
      photoUrls: [PHOTO_ASSETS.cable],
      location: { lat: 36.7431, lng: 4.3692 },
    });

    activities.push(
      {
        id: 'act-demo-cable-rep',
        ticketId: tId,
        type: 'report_added',
        at: createdAt,
        actorId: 'citizen',
        payload: { alias: 'Citoyen #6014', merged: false },
        visibility: 'public',
      },
      {
        id: 'act-demo-cable-ai',
        ticketId: tId,
        type: 'ai_analyzed',
        at: addHoursIso(createdAt, 0.02),
        actorId: 'ai',
        payload: { category: 'lighting', urgency: 'critical', confidence: 'high' },
        visibility: 'internal',
      }
    );
  }

  // 3) Handwritten DEMO_LEAK: Water leak in Yakouren, High, 47 reports over 3 weeks, overdue, escalated to wilaya
  {
    const createdAt = addDaysIso(params.nowIso, -21);
    const deadlineAt = addDaysIso(params.nowIso, -18);
    const tId = DEMO_TICKET_IDS.LEAK;
    tickets.push({
      id: tId,
      number: 'TZO-2026-00003',
      ai: {
        title: {
          fr: 'Fuite majeure sur conduite principale à Yakouren',
          ar: 'تسرب كبير في القناة الرئيسية للمياه بإعكوران',
        },
        summary: {
          fr: 'Rupture sur conduite AEP entraînant un écoulement permanent sur la chaussée et des coupures dans les quartiers hauts.',
          ar: 'كسر في قناة التزويد بالمياه يتسبب في ضياع مستمر للمياه وانقطاعات في الأحياء العليا.',
        },
        category: 'water',
        urgency: 'high',
        urgencyReason: {
          fr: '47 signalements cumulés sur 3 semaines et forte perte d’eau potable.',
          ar: '47 بلاغاً متراكماً خلال 3 أسابيع مع ضياع كميات كبيرة من المياه.',
        },
        confidence: 'high',
      },
      category: 'water',
      urgency: 'high',
      status: 'in_progress',
      location: { lat: 36.7362, lng: 4.4384, address: 'Route de la Forêt, Yakouren' },
      communeId: 'commune-yakouren',
      serviceId: 'srv-yakouren-water',
      assigneeId: 'user-agt-srv-yakouren-water-1',
      createdAt,
      lastReportAt: addHoursIso(params.nowIso, -2),
      reportCount: 47,
      deadlineAt,
      escalationLevel: 'wilaya',
      resolvedAt: null,
      closedAt: null,
      proofPhotoUrl: null,
      rejectionReason: null,
      flagged: null,
    });

    for (let i = 0; i < 47; i++) {
      const repAt = addHoursIso(createdAt, Math.round((i * 21 * 24) / 47));
      reports.push({
        id: `rep-demo-leak-${i + 1}`,
        ticketId: tId,
        citizenAlias: `Citoyen #${2100 + i * 13}`,
        createdAt: repAt,
        text:
          i % 3 === 0
            ? 'el ma rah ysil men 3 semaines f Yakouren, hada bezzaf!'
            : i % 3 === 1
            ? 'تسرب المياه مستمر منذ ثلاثة أسابيع والطريق غارق'
            : 'Toujours aucune réparation sur la fuite principale près du carrefour.',
        photoUrls: i < 2 ? [PHOTO_ASSETS.water] : [],
        location: { lat: 36.7362, lng: 4.4384 },
      });
    }

    activities.push(
      {
        id: 'act-demo-leak-1',
        ticketId: tId,
        type: 'report_added',
        at: createdAt,
        actorId: 'citizen',
        payload: { alias: 'Citoyen #2100', merged: false },
        visibility: 'public',
      },
      {
        id: 'act-demo-leak-2',
        ticketId: tId,
        type: 'escalated',
        at: addDaysIso(params.nowIso, -17),
        actorId: 'system',
        payload: { from: 'service', to: 'commune' },
        visibility: 'internal',
      },
      {
        id: 'act-demo-leak-3',
        ticketId: tId,
        type: 'escalated',
        at: addDaysIso(params.nowIso, -11),
        actorId: 'system',
        payload: { from: 'commune', to: 'daira' },
        visibility: 'internal',
      },
      {
        id: 'act-demo-leak-4',
        ticketId: tId,
        type: 'escalated',
        at: addDaysIso(params.nowIso, -5),
        actorId: 'system',
        payload: { from: 'daira', to: 'wilaya' },
        visibility: 'internal',
      }
    );
  }

  // 4) Handwritten DEMO_WASTE: Illegal dump in Fréha, resolved with proof photo
  {
    const createdAt = addDaysIso(params.nowIso, -6);
    const resolvedAt = addHoursIso(params.nowIso, -14);
    const deadlineAt = addDaysIso(createdAt, 5);
    const tId = DEMO_TICKET_IDS.WASTE;
    tickets.push({
      id: tId,
      number: 'TZO-2026-00004',
      ai: {
        title: {
          fr: 'Dépôt sauvage et bacs débordants à Fréha centre',
          ar: 'نقطة سوداء للنفايات وسط بلدية فريحة',
        },
        summary: {
          fr: 'Accumulation de déchets ménagers autour des conteneurs sur le trottoir est.',
          ar: 'تراكم النفايات المنزلية حول الحاويات في الجهة الشرقية.',
        },
        category: 'waste',
        urgency: 'medium',
        urgencyReason: {
          fr: 'Zone résidentielle dense nécessitant enlèvement rapide.',
          ar: 'منطقة سكنية مكتظة تتطلب رفعاً سريعاً للنفايات.',
        },
        confidence: 'high',
      },
      category: 'waste',
      urgency: 'medium',
      status: 'resolved',
      location: { lat: 36.7531, lng: 4.3168, address: 'Rue du Marché, Fréha' },
      communeId: 'commune-freha',
      serviceId: 'srv-freha-waste',
      assigneeId: 'user-agt-srv-freha-waste-1',
      createdAt,
      lastReportAt: addDaysIso(params.nowIso, -5),
      reportCount: 4,
      deadlineAt,
      escalationLevel: 'service',
      resolvedAt,
      closedAt: null,
      proofPhotoUrl: PHOTO_ASSETS.proof,
      rejectionReason: null,
      flagged: null,
    });

    reports.push({
      id: 'rep-demo-waste-1',
      ticketId: tId,
      citizenAlias: 'Citoyen #7410',
      createdAt,
      text: 'zbala m3amra 9odam el marché ta3 Fréha',
      photoUrls: [PHOTO_ASSETS.waste],
      location: { lat: 36.7531, lng: 4.3168 },
    });

    activities.push(
      {
        id: 'act-demo-waste-1',
        ticketId: tId,
        type: 'status_changed',
        at: resolvedAt,
        actorId: 'user-mgr-srv-freha-waste',
        payload: { from: 'in_progress', to: 'resolved' },
        visibility: 'public',
      },
      {
        id: 'act-demo-waste-2',
        ticketId: tId,
        type: 'proof_uploaded',
        at: resolvedAt,
        actorId: 'user-mgr-srv-freha-waste',
        payload: { photoUrl: PHOTO_ASSETS.proof },
        visibility: 'public',
      }
    );
  }

  // 5) ~176 generated tickets across the last 60 days
  const STATUS_WEIGHTS: TicketStatus[] = [
    ...Array(15).fill('new'),
    ...Array(15).fill('assigned'),
    ...Array(20).fill('in_progress'),
    ...Array(10).fill('resolved'),
    ...Array(30).fill('closed'),
    ...Array(5).fill('rejected'),
    ...Array(5).fill('reopened'),
  ];

  const URGENCY_WEIGHTS: Urgency[] = [
    ...Array(5).fill('critical'),
    ...Array(20).fill('high'),
    ...Array(45).fill('medium'),
    ...Array(30).fill('low'),
  ];

  const FLAG_REASONS: TicketFlagReason[] = [
    'low_confidence',
    'photo_rejected',
    'spam',
    'agent_flag',
  ];

  for (let i = 0; i < 176; i++) {
    const seq = i + 5;
    const id = `ticket-gen-${String(seq).padStart(4, '0')}`;
    const number = `TZO-2026-${String(seq).padStart(5, '0')}`;

    const commune = communes[i % communes.length];
    const cat = CATEGORIES[(i * 3 + faker.number.int({ min: 0, max: 6 })) % CATEGORIES.length];
    const srv =
      serviceByCommuneAndType.get(`${commune.id}:${cat.defaultService}`) ??
      params.services.find((s) => s.communeId === commune.id)!;

    const templates = CATEGORY_TEMPLATES[cat.id];
    const tpl = templates[i % templates.length];

    const status = STATUS_WEIGHTS[faker.number.int({ min: 0, max: STATUS_WEIGHTS.length - 1 })];
    const urgency = URGENCY_WEIGHTS[faker.number.int({ min: 0, max: URGENCY_WEIGHTS.length - 1 })];

    // Spread createdAt over last 58 days; ensure some are today
    const ageHours =
      i < 12
        ? faker.number.int({ min: 1, max: 18 })
        : faker.number.int({ min: 24, max: 58 * 24 });
    const createdAt = addHoursIso(params.nowIso, -ageHours);

    // Report count distribution: 70% = 1, 20% = 2-5, 8% = 6-20, 2% = 21-45
    const rRoll = faker.number.int({ min: 1, max: 100 });
    const reportCount =
      rRoll <= 70
        ? 1
        : rRoll <= 90
        ? faker.number.int({ min: 2, max: 5 })
        : rRoll <= 98
        ? faker.number.int({ min: 6, max: 18 })
        : faker.number.int({ min: 21, max: 42 });

    const deadlineAt = computeDeadlineAt(createdAt, urgency, cat, rules);

    const staff = agentsByService.get(srv.id) ?? [];
    const agent = staff.find((u) => u.role === 'service_agent') ?? staff[0] ?? null;
    const assigneeId =
      status === 'new' || status === 'rejected'
        ? null
        : srv.id === 'srv-azazga-roads' && i % 2 === 0
        ? DEMO_USER_IDS.KARIM
        : agent?.id ?? null;

    let resolvedAt: string | null = null;
    let closedAt: string | null = null;
    let proofPhotoUrl: string | null = null;
    let rejectionReason: I18nText | null = null;

    if (status === 'resolved' || status === 'closed') {
      const resolveDelay = Math.min(ageHours - 1, faker.number.int({ min: 6, max: 160 }));
      resolvedAt = addHoursIso(createdAt, Math.max(2, resolveDelay));
      proofPhotoUrl = PHOTO_ASSETS.proof;
    }
    if (status === 'closed' && resolvedAt) {
      closedAt = addHoursIso(resolvedAt, faker.number.int({ min: 12, max: 120 }));
    }
    if (status === 'rejected') {
      rejectionReason = {
        fr: 'Signalement en doublon ou hors domaine public communal.',
        ar: 'بلاغ مكرر أو خارج نطاق الملك العمومي البلدي.',
      };
    }

    const latJitter = (faker.number.float({ min: -0.012, max: 0.012 }));
    const lngJitter = (faker.number.float({ min: -0.014, max: 0.014 }));
    const loc = {
      lat: Number((commune.center.lat + latJitter).toFixed(5)),
      lng: Number((commune.center.lng + lngJitter).toFixed(5)),
      address: `${tpl.addresses[i % tpl.addresses.length]}, ${commune.name.fr.replace('Commune d’', '').replace('Commune de ', '')}`,
    };

    const isFlagged = i >= 168 && status !== 'closed';
    const flagged = isFlagged
      ? {
          reason: FLAG_REASONS[i % FLAG_REASONS.length],
          note: 'Vérification manuelle requise par le modérateur.',
        }
      : null;

    const ticket: Ticket = {
      id,
      number,
      ai: {
        title: tpl.title,
        summary: tpl.summary,
        category: cat.id,
        urgency,
        urgencyReason: tpl.urgencyReason,
        confidence: isFlagged && flagged?.reason === 'low_confidence' ? 'low' : 'high',
      },
      category: cat.id,
      urgency,
      status,
      location: loc,
      communeId: commune.id,
      serviceId: srv.id,
      assigneeId,
      createdAt,
      lastReportAt: createdAt,
      reportCount,
      deadlineAt,
      escalationLevel: 'service',
      resolvedAt,
      closedAt,
      proofPhotoUrl,
      rejectionReason,
      flagged,
    };

    // Generate matching CitizenReports (cap stored detail rows at 8 for perf while keeping reportCount accurate, or full up to 20)
    const reportsToCreate = Math.min(reportCount, 12);
    let latestReportAt = createdAt;
    for (let r = 0; r < reportsToCreate; r++) {
      const repOffset = Math.round((r * Math.max(1, ageHours - 1)) / Math.max(1, reportsToCreate));
      const repAt = addHoursIso(createdAt, repOffset);
      if (Date.parse(repAt) > Date.parse(latestReportAt)) {
        latestReportAt = repAt;
      }
      reports.push({
        id: `rep-${id}-${r + 1}`,
        ticketId: id,
        citizenAlias: `Citoyen #${1000 + ((i * 37 + r * 19) % 8999)}`,
        createdAt: repAt,
        text: tpl.citizenTexts[(i + r) % tpl.citizenTexts.length],
        photoUrls: r === 0 ? [photoForCategory(cat.id, i)] : [],
        location: loc,
      });
    }
    ticket.lastReportAt = latestReportAt;

    activities.push({
      id: `act-${id}-rep`,
      ticketId: id,
      type: 'report_added',
      at: createdAt,
      actorId: 'citizen',
      payload: { count: reportCount },
      visibility: 'public',
    });

    if (assigneeId) {
      activities.push({
        id: `act-${id}-assign`,
        ticketId: id,
        type: 'assigned',
        at: addHoursIso(createdAt, 2),
        actorId: staff.find((u) => u.role === 'service_manager')?.id ?? DEMO_USER_IDS.SAMIR,
        payload: { assigneeId },
        visibility: 'public',
      });
    }

    if (resolvedAt) {
      activities.push({
        id: `act-${id}-res`,
        ticketId: id,
        type: 'status_changed',
        at: resolvedAt,
        actorId: assigneeId ?? DEMO_USER_IDS.SAMIR,
        payload: { from: 'in_progress', to: 'resolved' },
        visibility: 'public',
      });
    }

    tickets.push(ticket);
  }

  // Run escalation evaluator once on generated tickets so overdue ones are escalated realistically
  const pendingEsc = evaluateEscalations(tickets, activities, CATEGORIES, rules, params.nowIso);
  for (const esc of pendingEsc) {
    const t = tickets.find((x) => x.id === esc.ticketId);
    if (t && !Object.values(DEMO_TICKET_IDS).includes(t.id as never)) {
      t.escalationLevel = esc.to;
      activities.push({
        id: `act-esc-${t.id}-${esc.to}`,
        ticketId: t.id,
        type: 'escalated',
        at: addHoursIso(t.deadlineAt, 1),
        actorId: 'system',
        payload: { from: esc.from, to: esc.to },
        visibility: 'internal',
      });
    }
  }

  return { tickets, reports, activities };
}
