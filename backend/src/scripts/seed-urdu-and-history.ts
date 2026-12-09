import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource, Repository } from 'typeorm';
import { Difficulty, QuizMode, UserRole } from '../common/enums';
import { buildTypeOrmOptions } from '../database/data-source';
import { resolveQuestionImageUrl } from '../database/question-image-urls';
import { Category, Question, QuestionOption, Quiz, User } from '../entities';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

interface QuestionSeedItem {
  question_text: string;
  legacy_question_text?: string;
  difficulty: Difficulty;
  explanation: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

interface QuizSeedSpec {
  title: string;
  description: string;
  mode: QuizMode;
  duration_minutes: number;
  total_questions: number;
  passing_score: number;
}

const URDU_QUESTIONS: QuestionSeedItem[] = [
  // Poets & Poetic Prosody (7)
  {
    question_text:
      'Allama Muhammad Iqbal developed the philosophical concept of "Khudi" (self-realization and inner agency). Which 1915 Persian poetic work first systematically articulated this philosophy before his Urdu collection "Bang-e-Dra"?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Iqbal first expounded his philosophy of Khudi in his 1915 Persian mathnavi "Asrar-e-Khudi" (Secrets of the Self), later followed by "Rumuz-e-Bekhudi" (1918) and his first Urdu anthology "Bang-e-Dra" (1924).',
    options: [
      'Asrar-e-Khudi (Secrets of the Self)',
      'Zarb-e-Kalim (The Rod of Moses)',
      'Armughan-e-Hijaz (Gift of the Hijaz)',
      'Payam-e-Mashriq (Message of the East)',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'Before adopting "Ghalib" as his famous signature pen name (Takhallus), which earlier pen name did Mirza Asadullah Khan use in many of his early youthful couplets?',
    difficulty: Difficulty.EASY,
    explanation:
      'Mirza Asadullah Khan began composing ghazals under the early Takhallus "Asad" before adopting "Ghalib" (meaning triumphant/pre-eminent). He famously even retained "Asad" in several well-known early couplets.',
    options: ['Shauq', 'Asad', 'Zauq', 'Dagh'],
    correctIndex: 1,
  },
  {
    question_text:
      'Revered by later poets such as Ghalib and Nasikh with the honorific "Khuda-e-Sukhan" (Lord of Poetic Eloquence), how many volumes (Diwans) of Urdu poetry did Mir Taqi Mir compile across his lifetime?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Mir Taqi Mir compiled six substantial Urdu Diwans over his career in Delhi and Lucknow, alongside one Persian Diwan and his Persian memoir "Zikr-e-Mir".',
    options: [
      'A single posthumous anthology',
      'Two Urdu Diwans',
      'Six Urdu Diwans (plus one Persian Diwan)',
      'Twelve Urdu verse plays only',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'Which celebrated August 1947 nazm by Progressive poet Faiz Ahmed Faiz opens with the bittersweet line "Ye daagh daagh ujala, ye shab-gazeeda sahar" reflecting the human anguish of Partition?',
    difficulty: Difficulty.EASY,
    explanation:
      '"Subh-e-Azadi" (Dawn of Freedom), published in "Dast-e-Saba", captures Faiz Ahmed Faiz’s poignant lament that independence arrived scarred by displacement and communal violence.',
    options: [
      'Subh-e-Azadi (Dawn of Freedom)',
      'Intisaab (Dedication)',
      'Sheeshon Ka Maseeha',
      'Raqeeb Se (To the Rival)',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'Parveen Shakir transformed modern Urdu poetry in 1976 with her debut collection "Khushbu", bringing an authentic feminine sensibility to love, nature, and social nuance. Which prestigious Pakistani literary honor did "Khushbu" win soon after publication?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Published in 1976 when Parveen Shakir was only 24, "Khushbu" won the prestigious Adamjee Literary Award and established her as one of the defining modern Urdu poets.',
    options: [
      'Ghalib Academy Medal',
      'Adamjee Literary Award',
      'Iqbal Centenary Chair',
      'Khwaja Mir Dard Prize',
    ],
    correctIndex: 1,
  },
  {
    question_text:
      'Famous for existential wit and razor-sharp introspection, Jaun Elia published his debut book "Shayad" in 1991 at age sixty. Which celebrated collection of his Urdu poetry was compiled and released posthumously after 2002?',
    difficulty: Difficulty.HARD,
    explanation:
      'Following Jaun Elia’s death in November 2002, Khalid Ahmad Ansari compiled his unpublished and scattered verses into posthumous volumes including "Gumaan", "Lekin", and "Goya" (following "Yaani").',
    options: [
      'Dast-e-Tah-e-Sang',
      'Baal-e-Jibreel',
      'Kulliyat-e-Momin',
      'Gumaan (followed by Lekin and Goya)',
    ],
    correctIndex: 3,
  },
  {
    question_text:
      'In classical Urdu ghazal prosody, what is the specific technical term when a poet composes a second consecutive rhyming opening couplet immediately following the Matla?',
    legacy_question_text:
      'Building on the classical ghazal anatomy shown in the diagram, what is the specific technical term when a poet composes a second consecutive rhyming opening couplet immediately following the Matla?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'When a ghazal features a second opening couplet sharing both Qafiya and Radif in both lines (misras) right after the Matla, prosodists term it "Husn-e-Matla" or "Matla-e-Sani".',
    options: [
      'Husn-e-Matla (Matla-e-Sani)',
      'Tazmeen',
      'Musaddas',
      'Rubaiyat',
    ],
    correctIndex: 0,
  },

  // Comedy & Satire / Tanz-o-Mizah (6)
  {
    question_text:
      'Banker-turned-master humorist Mushtaq Ahmad Yusufi created a sharp-tongued, philosophically eccentric friend whose witty monologues anchor "Khaakam Ba-dahan" and "Zarguzasht". Who is this memorable literary persona?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Mirza Abdul Wadood Baig is Mushtaq Ahmad Yusufi’s beloved fictional foil and witty conversationalist whose deadpan observations carry much of Yusufi’s finest cultural satire.',
    options: [
      'Chacha Chakkan',
      'Mirza Abdul Wadood Baig',
      'Colonel Faridi',
      'Inspector Jamshed',
    ],
    correctIndex: 1,
  },
  {
    question_text:
      'In Patras Bokhari’s beloved 1930 collection "Patras Ke Mazameen", the narrator buys a creaking second-hand bicycle that turns his morning ride into slapstick disaster. What is the title of that famous humorous essay?',
    difficulty: Difficulty.EASY,
    explanation:
      'In "Marhoom Ki Yaad Mein" (In Memory of the Departed), Patras receives his friend Mirza’s ancient bicycle and suffers comical mechanical breakdowns through bustling Lahore streets.',
    options: [
      'Kuttey (Dogs)',
      'Mureedpur Ka Peer',
      'Marhoom Ki Yaad Mein',
      'Savere Jo Kal Aankh Meri Khuli',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'Major General Shafiq-ur-Rahman introduced breezy campus romance and playful mischief into Urdu comedy with "Kirnein" (1941) and "Himaqatein". Which classic humor collection of his is also titled after ocean waves?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Alongside "Kirnein", "Shagufe", and "Himaqatein", Shafiq-ur-Rahman authored "Lehrein" (Waves) and "Mad-o-Jazar" (High and Low Tides), sustaining his signature gentle irony.',
    options: [
      'Lehrein (Waves)',
      'Chahar Darvesh',
      'Bagh-o-Bahar',
      'Sab Ras',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'In Syed Imtiaz Ali Taj’s classic domestic farce "Chacha Chakkan Ne Tasveer Tangi", what inevitably happens when Chacha decides to hang one small framed picture on the drawing-room wall?',
    difficulty: Difficulty.EASY,
    explanation:
      'Inspired in spirit by Jerome K. Jerome’s Uncle Podger, Chacha Chakkan mobilizes every child and servant for hammers, ladders, and bandages, leaving scarred walls and comic uproar.',
    options: [
      'He silently installs a brass hook before dawn without waking anyone',
      'He hires a royal court architect from Lucknow',
      'He drafts the entire household for tools and causes comical chaos across the room',
      'He composes a serious elegy instead of touching the wall',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'What comedic device makes Ibn-e-Insha’s parody classic "Urdu Ki Aakhri Kitab" such a sharp satire of South Asian history, textbooks, and civic habits?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Ibn-e-Insha imitates the grave, oversimplified cadence of primary school primers ("Chauthi Jamaat Ki Kitab") to deliver deadpan satirical definitions of kings, geography, and modern bureaucracy.',
    options: [
      'Writing literal translations of European railway laws in Persian couplets',
      'Delivering biting satirical definitions in the innocent tone of a school textbook',
      'Removing every verb from each paragraph across twenty chapters',
      'Reprinting official census tables verbatim without commentary',
    ],
    correctIndex: 1,
  },
  {
    question_text:
      'In Shaukat Thanvi’s celebrated radio satire and sketch "Swadeshi Rail", why does an ordinary train trip become an unforgettable comedy of manners?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Thanvi satirizes bureaucratic inefficiency, endless passenger etiquette disputes, confused announcements, and humorous station stops that make a "local" express slower than walking.',
    options: [
      'The locomotive sails across the Arabian Sea without tracks',
      'Masked assassins hijack a diplomatic mail wagon',
      'Passengers communicate strictly through classical Persian mushairas',
      'Overzealous etiquette, comical disputes, and endless delays turn the trip into farce',
    ],
    correctIndex: 3,
  },

  // Thrillers & Espionage / Jasoosi (4)
  {
    question_text:
      'Created by Ibn-e-Safi in "Khaufnak Imarat" (1955), Dr. Ali Imran holds an Oxford Ph.D. yet behaves like an eccentric comic buffoon in society. What is his actual top-secret identity?',
    difficulty: Difficulty.EASY,
    explanation:
      'Behind his deliberately foolish public persona, Ali Imran is "X-2", the brilliant master strategist and Chief of the Secret Service.',
    options: [
      'Chief of the Secret Service operating covertly under a comic disguise',
      'A retired railway telegraph clerk living in Agra',
      'An international diamond thief pursued by Interpol',
      'A stage illusionist performing exclusively in Cairo',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'Starting with "Diler Mujrim" (1952), how does the iconic partnership of Colonel Ahmad Kamal Faridi and Captain Hameed give Ibn-e-Safi’s "Jasoosi Duniya" series its distinctive momentum?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Colonel Faridi brings icy composure, discipline, and forensic mastery, balanced by Captain Hameed’s witty irreverence, theatrical banter, and fearless loyalty in danger.',
    options: [
      'Both detectives never leave headquarters and refuse all dialogue',
      'Captain Hameed defects to international gangs in every alternate novel',
      'Colonel Faridi’s austere forensic logic contrasts with Captain Hameed’s irrepressible wit and daring',
      'They solve mysteries purely by consulting medieval astronomy charts',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'Debuting in "Piket Ka Shor" (1972), Ishtiaq Ahmad built an interconnected universe of youth detective novels around Inspector Jamshed’s family. Which parallel heroic detective did Ishtiaq Ahmad also create for his multi-team crossover novels?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Besides the Inspector Jamshed series (with Mehmood, Farooq, and Farzana), Ishtiaq Ahmad authored the Inspector Kamran Mirza series and the Shoki series, uniting them in epic "Khas Number" specials.',
    options: [
      'Inspector Kamran Mirza (and Shoki Brothers)',
      'Mirza Abdul Wadood Baig',
      'Chacha Chakkan',
      'Umrao Jaan Ada',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'In Mazhar Kaleem M.A.’s bestselling espionage continuation of the "Imran Series" featuring silent operative Black Zero, which two iconic women form the core of Ali Imran’s Secret Service squad alongside Captain Safdar and Joseph?',
    difficulty: Difficulty.HARD,
    explanation:
      'Alongside Captain Safdar, Joseph, Tanveer, and Black Zero, agents Juliana Fitzwater and Roshi (Roshinda) serve as central pillars of Secret Service field intelligence and combat.',
    options: [
      'Farzana and Seemi Shah',
      'Juliana Fitzwater and Roshi',
      'Umrao Jaan and Bano Qudsia',
      'Anarkali and Zebunnisa',
    ],
    correctIndex: 1,
  },

  // Classic & Modern Urdu Fiction / Afsana & Novels (3)
  {
    question_text:
      'In Saadat Hasan Manto’s haunting 1955 short story "Toba Tek Singh", what deeper tragedy is conveyed by Bishan Singh’s fragmented refrain and his refusal to choose between borders inside the asylum transfer?',
    difficulty: Difficulty.EASY,
    explanation:
      'Through Bishan Singh’s tragic end collapsing in the narrow no-man’s-land between barbed-wire fences, Manto exposes the absurdity and psychological trauma inflicted on ordinary lives by the 1947 Partition.',
    options: [
      'It is an encrypted cipher meant to signal armored trains across Punjab',
      'It satirizes courtroom Latin spoken by colonial judges',
      'It captures the shattered sense of home and belonging experienced by millions displaced in 1947',
      'He refuses transfer simply to win a humorous wager with fellow inmates',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'In Bano Qudsia’s landmark 1981 philosophical novel "Raja Gidh", which trio of academic characters anchors the main storyline exploring obsessive longing (Ishq-e-La-Hasil) alongside the symbolic Vulture King allegory?',
    difficulty: Difficulty.HARD,
    explanation:
      'In "Raja Gidh", narrator Qayyum watches Seemi Shah obsess over their charismatic mentor Professor Sohail, framing Bano Qudsia’s meditation on desire, madness (deewangi), and ethical sustenance.',
    options: [
      'Professor Sohail, Seemi Shah, and Qayyum',
      'Ali Imran, Captain Safdar, and Joseph',
      'Mirza Ghalib, Zauq, and Momin',
      'Bishan Singh, Fazal Din, and Roop Kaur',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'Published by Mirza Hadi Ruswa in 1899 and set in nineteenth-century Lucknow, what narrative framing makes "Umrao Jaan Ada" a milestone in the birth of the realistic Urdu novel?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Rather than using fantastic dastan adventures, Ruswa casts himself as listener-chronicler while Umrao Jaan Ada narrates her own life in first-person dialogue, blending psychological candor with Awadhi cultural history.',
    options: [
      'A supernatural dastan told in classical Sanskrit prose',
      'A military telegraph chronicle written during the Siege of Delhi',
      'A purely allegorical debate among mythical mountain birds',
      'An intimate first-person conversational memoir told directly to the author in Lucknow',
    ],
    correctIndex: 3,
  },
];

const HISTORY_EMPIRE_WAR_QUESTIONS: QuestionSeedItem[] = [
  {
    question_text:
      'During the two centuries of stability known as the Pax Romana beginning under Augustus (27 BCE), what core Roman engineering triumph transported clean mountain freshwater across valleys into public baths and cities?',
    difficulty: Difficulty.EASY,
    explanation:
      'Roman engineers used precision gravity gradients, arched stone arcades, and durable hydraulic concrete to build hundreds of kilometers of aqueducts supplying urban fountains, baths, and sanitation.',
    options: [
      'Coal-fired steam pumping towers',
      'Gravity-fed arched stone aqueducts using Roman concrete',
      'Cast-iron pressurized pipelines driven by windmills',
      'Seasonal ice barges floated down the Mediterranean Sea',
    ],
    correctIndex: 1,
  },
  {
    question_text:
      'Under Emperor Akbar’s "Mansabdari" administrative framework in the Mughal Empire, what two distinct numerical ranks did "Zat" and "Sawar" represent for an imperial noble?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'In Akbar’s dual-rank system, "Zat" fixed the officer’s personal status and salary grade in court hierarchy, while "Sawar" dictated the exact number of mounted cavalry troops they had to maintain for imperial service.',
    options: [
      '"Zat" set river toll taxes while "Sawar" measured temple endowments',
      '"Zat" counted naval galleons while "Sawar" assigned fortress bricks',
      '"Zat" determined personal court rank/salary while "Sawar" specified cavalry troops maintained',
      '"Zat" tracked rice harvests while "Sawar" fixed silk export tariffs',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'During the reign of Ottoman Sultan Suleiman the Magnificent (1520–1566), which visionary Chief Imperial Architect designed monumental domes such as the Suleymaniye Mosque in Istanbul and the Selimiye Mosque in Edirne?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Mimar Sinan (c. 1489–1588) served as Chief Ottoman Architect under three sultans, designing over 300 major structures and perfecting dome acoustics and structural equilibrium.',
    options: [
      'Mimar Sinan',
      'Ibn Battuta',
      'Tariq ibn Ziyad',
      'Nizam al-Mulk',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'Spanning from East Asia to Eastern Europe, how did the Mongol Empire’s "Yam" relay system enable urgent imperial dispatches to travel over 200 miles in a single day?',
    difficulty: Difficulty.EASY,
    explanation:
      'Couriers carrying official metallic identity tablets ("paiza") rode at full gallop between fortified Yam waystations, immediately swapping exhausted mounts for fresh horses and provisions.',
    options: [
      'Relay runners carried carved bronze bells strictly along desert riverbeds',
      'Mounted couriers bearing a "paiza" passport switched to fresh horses at spaced relay posts',
      'Wooden semaphore towers burned olive oil lanterns across mountain peaks',
      'Trained eagles transported silk scrolls solely between Karakorum and Moscow',
    ],
    correctIndex: 1,
  },
  {
    question_text:
      'In founding the vast Achaemenid Persian Empire and conquering Babylon in 539 BCE, what famous administrative policy did Cyrus the Great proclaim — commemorated on the clay Cyrus Cylinder?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Rather than destroying local shrines, Cyrus the Great respected regional gods, restored temples, and allowed exiled communities (such as the Judeans in Babylon) to return home while integrating provinces under royal law.',
    options: [
      'Confiscating every local shrine and banning all non-Persian scripts',
      'Relocating conquered populations exclusively to coastal Aegean islands',
      'Granting religious tolerance, restoring local sanctuaries, and permitting exiles to return home',
      'Abolishing taxation across Asia in favor of mandatory five-year naval conscription',
    ],
    correctIndex: 2,
  },
  {
    question_text:
      'After witnessing the immense human toll of the Kalinga War (c. 261 BCE), Mauryan Emperor Ashoka carved public stone edicts across his empire advocating which fundamental shift in statecraft?',
    difficulty: Difficulty.EASY,
    explanation:
      'Shocked by the bloodshed in Kalinga, Ashoka renounced aggressive expansion ("Bherighosha") in favor of "Dhamma-vijaya" — ethical governance, religious harmony, animal welfare, and public compassion.',
    options: [
      'Replacing aggressive war conquest with ethical governance, mercy, and Dhamma',
      'Expanding forced naval expeditions into the Mediterranean basin',
      'Replacing stone inscriptions exclusively with secret oral court decrees',
      'Mandating bronze fortification walls around every rural village',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'At the First Battle of Panipat (21 April 1526), Zahir-ud-din Babur defeated Sultan Ibrahim Lodi despite far fewer troops. How did Babur’s "Araba" wagon barrier and "Tulughma" maneuver work together to win?',
    difficulty: Difficulty.HARD,
    explanation:
      'Babur linked ox-carts ("Araba") with rawhide chains as a mobile parapet protecting his Ottoman-trained artillery and matchlocks, pinning Lodi’s army in front while agile horse-archers executed Tulughma flanking envelopments.',
    options: [
      'Armed river barges cut off Delhi’s canal traffic during a six-month drought',
      'Babur dismounted every cavalryman to form a stationary wooden fortress without cannons',
      'War elephants charged uphill during an unseasonal blizzard in late April',
      'Chained gun-wagons shielded front artillery while mobile flanking cavalry enveloped Lodi’s rear',
    ],
    correctIndex: 3,
  },
  {
    question_text:
      'At the Battle of Thermopylae (480 BCE), how did the geography of the coastal pass enable King Leonidas and a small Greek alliance to stall Xerxes’ massive Persian force for three days?',
    difficulty: Difficulty.EASY,
    explanation:
      'Wedged between steep cliffs and the Malian Gulf, the narrow defile prevented Persian cavalry and overwhelming infantry numbers from spreading out, letting heavily armored Greek hoplite phalanxes hold a tight front.',
    options: [
      'Frozen winter straits trapped Persian warships in thick sea ice',
      'The tight pass between mountain and sea neutralized Persian cavalry and numerical superiority',
      'Underground mines collapsed the Aegean coast before sunrise',
      'Spartan heavy cavalry outnumbered the entire Persian army',
    ],
    correctIndex: 1,
  },
  {
    question_text:
      'During the Battle of Waterloo (18 June 1815), how did Duke of Wellington’s British and Allied infantry repeatedly withstand furious French cavalry charges while waiting for Prussian armies to arrive?',
    difficulty: Difficulty.MEDIUM,
    explanation:
      'Wellington’s regiments rapidly reformed into dense hollow squares bristling with fixed bayonets and staggered musket fire; horses instinctively veered away from unbroken walls of steel.',
    options: [
      'They formed tightly disciplined hollow infantry squares bristling with bayonets',
      'They diverted Belgian canal locks to flood the entire Mont-Saint-Jean plateau',
      'They launched ironclad steam trains across the ridge line',
      'They surrendered Hougoumont farm early to lure cavalry into mud pits',
    ],
    correctIndex: 0,
  },
  {
    question_text:
      'Following the brutal industrial warfare of World War I (1914–1918), which four major dynastic empires collapsed directly in the wake of the war and its post-war treaties?',
    legacy_question_text:
      'Comparing the global conflicts summarized in the chart, which four major dynastic empires collapsed directly in the wake of World War I (1914–1918) and its post-war treaties?',
    difficulty: Difficulty.HARD,
    explanation:
      'The German, Austro-Hungarian, Russian (Tsarist), and Ottoman Empires all disintegrated between 1917 and 1922, radically redrawing maps across Central Europe and the Middle East.',
    options: [
      'British, French, Belgian, and Portuguese Empires',
      'Roman, Byzantine, Mughal, and Safavid Empires',
      'Spanish, Dutch, Venetian, and Ming Empires',
      'German, Austro-Hungarian, Russian, and Ottoman Empires',
    ],
    correctIndex: 3,
  },
];

const URDU_QUIZZES: QuizSeedSpec[] = [
  {
    title: 'Urdu Poets, Wit & Classics Practice',
    description:
      'Visual practice quiz covering classical Urdu ghazal masters, prosody, Mazah essayists, and beloved fiction with real archival photos.',
    mode: QuizMode.PRACTICE,
    duration_minutes: 12,
    total_questions: 10,
    passing_score: 60,
  },
  {
    title: 'Urdu Literature, Comedy & Thriller Exam',
    description:
      'Proctored assessment across 15 Urdu questions spanning Iqbal, Ghalib, Yusufi, Patras, Ibn-e-Safi espionage thrillers, and Manto.',
    mode: QuizMode.PROCTORED_EXAM,
    duration_minutes: 20,
    total_questions: 15,
    passing_score: 70,
  },
];

const HISTORY_EMPIRE_WAR_QUIZ: QuizSeedSpec = {
  title: 'Past Empires & Historic Wars',
  description:
    'Focused visual assessment on ancient and early-modern empires, administration, and decisive battles across world history.',
  mode: QuizMode.PRACTICE,
  duration_minutes: 12,
  total_questions: 10,
  passing_score: 60,
};

function validateImageUrls(items: QuestionSeedItem[]): void {
  for (const item of items) {
    const resolved = resolveQuestionImageUrl(item.question_text);
    if (!resolved || !resolved.startsWith('https://')) {
      throw new Error(
        `Missing verified HTTPS image URL in question-image-urls.ts for: "${item.question_text}"`,
      );
    }
  }
}

function cleanupGeneratedSvgs(): number {
  const uploadsDir = path.resolve(__dirname, '../../uploads');
  if (!fs.existsSync(uploadsDir)) {
    return 0;
  }

  let removed = 0;
  for (const entry of fs.readdirSync(uploadsDir)) {
    if (
      entry.endsWith('.svg') &&
      (entry.startsWith('urdu-') || entry.startsWith('history-'))
    ) {
      fs.unlinkSync(path.join(uploadsDir, entry));
      removed += 1;
    }
  }
  return removed;
}

async function resolveOwnerForCategory(
  categoryName: string,
  instructors: User[],
  admin: User,
  preferAdminFallback: boolean,
): Promise<User> {
  const allottedInstructor = instructors.find((inst) =>
    (inst.assignedCategories ?? []).some(
      (cat) => cat.name.trim().toLowerCase() === categoryName.trim().toLowerCase(),
    ),
  );
  if (allottedInstructor) {
    return allottedInstructor;
  }
  return preferAdminFallback ? admin : (instructors[0] ?? admin);
}

async function upsertCategory(
  categoryRepo: Repository<Category>,
  name: string,
  description: string,
  icon: string,
  ownerId: string,
): Promise<Category> {
  let category = await categoryRepo.findOne({ where: { name } });
  if (!category) {
    category = await categoryRepo.save(
      categoryRepo.create({
        name,
        description,
        icon,
        created_by: ownerId,
      }),
    );
    console.log(`Created category: ${category.name}`);
  } else {
    console.log(`Using existing category: ${category.name}`);
  }
  return category;
}

async function upsertQuestionsWithOptions(
  questionRepo: Repository<Question>,
  optionRepo: Repository<QuestionOption>,
  category: Category,
  ownerId: string,
  items: QuestionSeedItem[],
): Promise<{ inserted: number; updated: number; skipped: number }> {
  const existing = await questionRepo.find({
    where: { category_id: category.category_id },
  });
  const byText = new Map(existing.map((q) => [q.question_text.trim(), q]));

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of items) {
    const imageUrl = resolveQuestionImageUrl(item.question_text);
    const found =
      byText.get(item.question_text.trim()) ??
      (item.legacy_question_text ? byText.get(item.legacy_question_text.trim()) : undefined);

    if (found) {
      let dirty = false;
      if (found.question_text.trim() !== item.question_text.trim()) {
        found.question_text = item.question_text;
        dirty = true;
      }
      if (found.image_url !== imageUrl) {
        found.image_url = imageUrl;
        dirty = true;
      }
      if (dirty) {
        await questionRepo.save(found);
        updated += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    const savedQuestion = await questionRepo.save(
      questionRepo.create({
        category_id: category.category_id,
        instructor_id: ownerId,
        question_text: item.question_text,
        image_url: imageUrl,
        declared_difficulty: item.difficulty,
        marks: 1,
        explanation: item.explanation,
      }),
    );

    const optionEntities = item.options.map((optionText, idx) =>
      optionRepo.create({
        question_id: savedQuestion.question_id,
        option_text: optionText,
        is_correct: idx === item.correctIndex,
      }),
    );
    await optionRepo.save(optionEntities);
    inserted += 1;
  }

  return { inserted, updated, skipped };
}

async function ensureQuiz(
  quizRepo: Repository<Quiz>,
  category: Category,
  ownerId: string,
  spec: QuizSeedSpec,
): Promise<boolean> {
  const existing = await quizRepo.findOne({
    where: { category_id: category.category_id, title: spec.title },
  });
  if (existing) {
    if (existing.description !== spec.description) {
      existing.description = spec.description;
      await quizRepo.save(existing);
    }
    return false;
  }

  await quizRepo.save(
    quizRepo.create({
      category_id: category.category_id,
      instructor_id: ownerId,
      title: spec.title,
      description: spec.description,
      mode: spec.mode,
      duration_minutes: spec.duration_minutes,
      total_questions: spec.total_questions,
      passing_score: spec.passing_score,
      is_published: true,
    }),
  );
  return true;
}

async function seedUrduAndHistory() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing in backend/.env');
  }

  validateImageUrls([...URDU_QUESTIONS, ...HISTORY_EMPIRE_WAR_QUESTIONS]);
  const removedSvgs = cleanupGeneratedSvgs();
  if (removedSvgs > 0) {
    console.log(`Removed ${removedSvgs} generated SVG file(s) from backend/uploads/.`);
  }

  const dataSource = new DataSource(
    buildTypeOrmOptions(process.env.DATABASE_URL, process.env.DB_SSL, true),
  );
  await dataSource.initialize();
  console.log('Connected to Neon PostgreSQL database.');

  try {
    const userRepo = dataSource.getRepository(User);
    const categoryRepo = dataSource.getRepository(Category);
    const questionRepo = dataSource.getRepository(Question);
    const optionRepo = dataSource.getRepository(QuestionOption);
    const quizRepo = dataSource.getRepository(Quiz);

    const instructors = await userRepo.find({
      where: { role: UserRole.INSTRUCTOR },
      relations: ['assignedCategories'],
      order: { created_at: 'ASC' },
    });
    const admin = await userRepo.findOne({
      where: { role: UserRole.ADMIN },
      order: { created_at: 'ASC' },
    });

    if (!admin && instructors.length === 0) {
      throw new Error('No Admin or Instructor user found in database. Run base seed first.');
    }
    const fallbackAdmin = admin ?? instructors[0];

    const urduOwner = await resolveOwnerForCategory('Urdu', instructors, fallbackAdmin, true);
    const urduCategory = await upsertCategory(
      categoryRepo,
      'Urdu',
      'Urdu poetry, classical prosody, humorous essays (Tanz-o-Mizah), espionage thrillers (Jasoosi), and timeless Urdu fiction.',
      'BookOpen',
      urduOwner.user_id,
    );

    const urduStats = await upsertQuestionsWithOptions(
      questionRepo,
      optionRepo,
      urduCategory,
      urduOwner.user_id,
      URDU_QUESTIONS,
    );
    console.log(
      `Urdu questions -> inserted: ${urduStats.inserted}, updated: ${urduStats.updated}, unchanged: ${urduStats.skipped} (owner: ${urduOwner.full_name})`,
    );

    let urduQuizzesCreated = 0;
    for (const quizSpec of URDU_QUIZZES) {
      if (await ensureQuiz(quizRepo, urduCategory, urduOwner.user_id, quizSpec)) {
        urduQuizzesCreated += 1;
      }
    }

    const historyOwner = await resolveOwnerForCategory(
      'History',
      instructors,
      fallbackAdmin,
      false,
    );
    const historyCategory = await upsertCategory(
      categoryRepo,
      'History',
      'World civilizations, classical empires, historic wars, treaties, and geopolitical turning points.',
      'BookOpen',
      historyOwner.user_id,
    );

    const historyStats = await upsertQuestionsWithOptions(
      questionRepo,
      optionRepo,
      historyCategory,
      historyOwner.user_id,
      HISTORY_EMPIRE_WAR_QUESTIONS,
    );
    console.log(
      `History empire & war questions -> inserted: ${historyStats.inserted}, updated: ${historyStats.updated}, unchanged: ${historyStats.skipped} (owner: ${historyOwner.full_name})`,
    );

    const historyQuizCreated = await ensureQuiz(
      quizRepo,
      historyCategory,
      historyOwner.user_id,
      HISTORY_EMPIRE_WAR_QUIZ,
    );

    const urduTotalQuestions = await questionRepo.count({
      where: { category_id: urduCategory.category_id },
    });
    const urduHttpsQuestions = await questionRepo
      .createQueryBuilder('q')
      .where('q.category_id = :categoryId', { categoryId: urduCategory.category_id })
      .andWhere("q.image_url LIKE 'https://%'")
      .getCount();
    const urduTotalQuizzes = await quizRepo.count({
      where: { category_id: urduCategory.category_id },
    });

    const historyTotalQuestions = await questionRepo.count({
      where: { category_id: historyCategory.category_id },
    });
    const historyHttpsQuestions = await questionRepo
      .createQueryBuilder('q')
      .where('q.category_id = :categoryId', { categoryId: historyCategory.category_id })
      .andWhere("q.image_url LIKE 'https://%'")
      .getCount();
    const historyTotalQuizzes = await quizRepo.count({
      where: { category_id: historyCategory.category_id },
    });

    console.log('\n=== Verification Summary ===');
    console.log(
      `Urdu -> total questions: ${urduTotalQuestions}, HTTPS URL images: ${urduHttpsQuestions}, quizzes: ${urduTotalQuizzes} (newly created: ${urduQuizzesCreated})`,
    );
    console.log(
      `History -> total questions: ${historyTotalQuestions}, HTTPS URL images: ${historyHttpsQuestions}, quizzes: ${historyTotalQuizzes} (newly created: ${historyQuizCreated ? 1 : 0})`,
    );
  } finally {
    await dataSource.destroy();
  }
}

seedUrduAndHistory().catch((error) => {
  console.error('Failed to seed Urdu and History questions:', error);
  process.exit(1);
});
