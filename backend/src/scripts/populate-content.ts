import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { Difficulty, QuizMode, UserRole } from '../common/enums';
import { buildTypeOrmOptions } from '../database/data-source';
import { resolveQuestionImageUrl } from '../database/question-image-urls';
import { Category, Question, QuestionOption, Quiz, User } from '../entities';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const NEW_CATEGORIES = [
  {
    name: 'History',
    description:
      'World civilizations, major historical eras, revolutions, empires, and landmark treaties',
    icon: 'BookOpen',
  },
];

interface SeedMcq {
  question_text: string;
  declared_difficulty: Difficulty;
  explanation: string;
  image_filename?: string;
  options: Array<{ option_text: string; is_correct: boolean }>;
}

interface SvgSpec {
  filename: string;
  categoryKey: string;
  keywordHints: string[];
  svg: string;
}

function makeSvgShell(title: string, subtitle: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="360" viewBox="0 0 760 360" role="img" aria-label="${title}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#eef2ff"/>
    </linearGradient>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#4f46e5"/>
    </marker>
    <marker id="arrowSlate" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
  </defs>
  <rect width="760" height="360" rx="16" fill="url(#bgGrad)" stroke="#cbd5e1" stroke-width="1.5"/>
  <rect x="0" y="0" width="760" height="58" rx="16" fill="#1e1b4b"/>
  <rect x="0" y="42" width="760" height="16" fill="#1e1b4b"/>
  <text x="28" y="27" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="16" font-weight="700" fill="#ffffff">${title}</text>
  <text x="28" y="46" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11.5" fill="#c7d2fe">${subtitle}</text>
  ${body}
</svg>`;
}

const SVG_SPECS: SvgSpec[] = [
  // ==================== HISTORY (4 SVGs) ====================
  {
    filename: 'history-timeline-eras.svg',
    categoryKey: 'History',
    keywordHints: ['river', 'mesopotamia', 'classical', 'era', 'civilization', 'bronze'],
    svg: makeSvgShell(
      'Chronological Arc of Major World Civilizations',
      'Bronze Age River Valleys to Classical Antiquity and Modern Era',
      `<line x1="55" y1="195" x2="705" y2="195" stroke="#4f46e5" stroke-width="3" marker-end="url(#arrow)"/>
       <g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <circle cx="110" cy="195" r="8" fill="#4f46e5"/>
         <rect x="45" y="96" width="130" height="68" rx="10" fill="#ffffff" stroke="#6366f1" stroke-width="1.5"/>
         <text x="110" y="120" font-size="11" font-weight="700" fill="#312e81">c. 3500 BCE</text>
         <text x="110" y="138" font-size="11" fill="#334155">Mesopotamia &amp;</text>
         <text x="110" y="153" font-size="11" fill="#334155">Indus / Nile Valleys</text>
         <line x1="110" y1="164" x2="110" y2="187" stroke="#6366f1" stroke-dasharray="3 3"/>

         <circle cx="265" cy="195" r="8" fill="#0284c7"/>
         <rect x="200" y="222" width="130" height="68" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="265" y="246" font-size="11" font-weight="700" fill="#0369a1">500 BCE – 500 CE</text>
         <text x="265" y="264" font-size="11" fill="#334155">Classical Greece,</text>
         <text x="265" y="279" font-size="11" fill="#334155">Rome, Maurya &amp; Han</text>
         <line x1="265" y1="203" x2="265" y2="222" stroke="#0284c7" stroke-dasharray="3 3"/>

         <circle cx="420" cy="195" r="8" fill="#059669"/>
         <rect x="355" y="96" width="130" height="68" rx="10" fill="#ffffff" stroke="#059669" stroke-width="1.5"/>
         <text x="420" y="120" font-size="11" font-weight="700" fill="#047857">500 – 1500 CE</text>
         <text x="420" y="138" font-size="11" fill="#334155">Islamic Golden Age,</text>
         <text x="420" y="153" font-size="11" fill="#334155">Feudalism &amp; Silk Road</text>
         <line x1="420" y1="164" x2="420" y2="187" stroke="#059669" stroke-dasharray="3 3"/>

         <circle cx="575" cy="195" r="8" fill="#d97706"/>
         <rect x="510" y="222" width="130" height="68" rx="10" fill="#ffffff" stroke="#d97706" stroke-width="1.5"/>
         <text x="575" y="246" font-size="11" font-weight="700" fill="#b45309">1500 – 1945 CE</text>
         <text x="575" y="264" font-size="11" fill="#334155">Renaissance, Treaties,</text>
         <text x="575" y="279" font-size="11" fill="#334155">Industrial &amp; Global Wars</text>
         <line x1="575" y1="203" x2="575" y2="222" stroke="#d97706" stroke-dasharray="3 3"/>
       </g>`,
    ),
  },
  {
    filename: 'history-silk-road-network.svg',
    categoryKey: 'History',
    keywordHints: ['silk road', 'trade', 'chang', 'samarkand', 'baghdad', 'constantinople'],
    svg: makeSvgShell(
      'Transcontinental Silk Road & Maritime Exchange Nodes',
      'Key Overland & Eurasian Commercial Hubs (Han Dynasty through 15th Century)',
      `<path d="M 640 165 Q 500 115 385 160 T 120 155" fill="none" stroke="#4f46e5" stroke-width="3" stroke-dasharray="7 4"/>
       <path d="M 630 210 Q 485 290 340 250 T 145 215" fill="none" stroke="#0284c7" stroke-width="2.5"/>
       <g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="570" y="135" width="140" height="44" rx="10" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="640" y="155" font-size="12" font-weight="700" fill="#1e1b4b">Chang&apos;an (Xi&apos;an)</text>
         <text x="640" y="170" font-size="10" fill="#475569">Silk, Paper, Porcelain</text>

         <rect x="405" y="112" width="128" height="44" rx="10" fill="#ffffff" stroke="#6366f1" stroke-width="1.5"/>
         <text x="469" y="132" font-size="12" font-weight="700" fill="#312e81">Samarkand</text>
         <text x="469" y="147" font-size="10" fill="#475569">Central Asian Oasis Hub</text>

         <rect x="255" y="152" width="124" height="44" rx="10" fill="#ffffff" stroke="#059669" stroke-width="1.5"/>
         <text x="317" y="172" font-size="12" font-weight="700" fill="#065f46">Baghdad</text>
         <text x="317" y="187" font-size="10" fill="#475569">House of Wisdom</text>

         <rect x="65" y="128" width="142" height="44" rx="10" fill="#ecfeff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="136" y="148" font-size="12" font-weight="700" fill="#0c4a6e">Constantinople</text>
         <text x="136" y="163" font-size="10" fill="#475569">Bosphorus Gateway</text>

         <rect x="255" y="255" width="250" height="40" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
         <text x="380" y="274" font-size="11" font-weight="600" fill="#0f172a">Maritime Spice Route (Indian Ocean &amp; Red Sea)</text>
         <text x="380" y="288" font-size="10" fill="#64748b">Monsoon winds enabled seasonal trade to Alexandria &amp; Venice</text>
       </g>`,
    ),
  },
  {
    filename: 'history-treaties-sovereignty.svg',
    categoryKey: 'History',
    keywordHints: ['treaty', 'westphalia', 'magna carta', 'sovereignty', 'versailles', 'charter'],
    svg: makeSvgShell(
      'Landmark Treaties & Evolution of Modern Sovereignty',
      'Constitutional Limits, State Sovereignty, and Multilateral Order',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="45" y="95" width="155" height="190" rx="12" fill="#ffffff" stroke="#6366f1" stroke-width="1.5"/>
         <rect x="45" y="95" width="155" height="34" rx="12" fill="#4f46e5"/>
         <text x="122" y="117" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">1215 CE</text>
         <text x="122" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#1e1b4b">Magna Carta</text>
         <text x="122" y="176" text-anchor="middle" font-size="10.5" fill="#475569">Limited royal authority;</text>
         <text x="122" y="192" text-anchor="middle" font-size="10.5" fill="#475569">foundation of due process</text>
         <text x="122" y="210" text-anchor="middle" font-size="10.5" fill="#475569">and rule of law.</text>

         <line x1="200" y1="190" x2="225" y2="190" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="228" y="95" width="155" height="190" rx="12" fill="#ffffff" stroke="#0284c7" stroke-width="1.5"/>
         <rect x="228" y="95" width="155" height="34" rx="12" fill="#0284c7"/>
         <text x="305" y="117" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">1648 CE</text>
         <text x="305" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#0c4a6e">Peace of Westphalia</text>
         <text x="305" y="176" text-anchor="middle" font-size="10.5" fill="#475569">Ended Thirty Years&apos; War;</text>
         <text x="305" y="192" text-anchor="middle" font-size="10.5" fill="#475569">established territorial</text>
         <text x="305" y="210" text-anchor="middle" font-size="10.5" fill="#475569">state sovereignty.</text>

         <line x1="383" y1="190" x2="408" y2="190" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="411" y="95" width="155" height="190" rx="12" fill="#ffffff" stroke="#d97706" stroke-width="1.5"/>
         <rect x="411" y="95" width="155" height="34" rx="12" fill="#d97706"/>
         <text x="488" y="117" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">1919 CE</text>
         <text x="488" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#78350f">Treaty of Versailles</text>
         <text x="488" y="176" text-anchor="middle" font-size="10.5" fill="#475569">Concluded WWI;</text>
         <text x="488" y="192" text-anchor="middle" font-size="10.5" fill="#475569">created League of</text>
         <text x="488" y="210" text-anchor="middle" font-size="10.5" fill="#475569">Nations &amp; reparations.</text>

         <line x1="566" y1="190" x2="591" y2="190" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="594" y="95" width="128" height="190" rx="12" fill="#ffffff" stroke="#059669" stroke-width="1.5"/>
         <rect x="594" y="95" width="128" height="34" rx="12" fill="#059669"/>
         <text x="658" y="117" text-anchor="middle" font-size="12" font-weight="700" fill="#ffffff">1945 CE</text>
         <text x="658" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">UN Charter</text>
         <text x="658" y="176" text-anchor="middle" font-size="10.5" fill="#475569">Collective security,</text>
         <text x="658" y="192" text-anchor="middle" font-size="10.5" fill="#475569">Bretton Woods &amp;</text>
         <text x="658" y="210" text-anchor="middle" font-size="10.5" fill="#475569">human rights.</text>
       </g>`,
    ),
  },
  {
    filename: 'history-industrial-revolutions.svg',
    categoryKey: 'History',
    keywordHints: ['industrial', 'steam', 'printing', 'revolution', 'mechanization', 'james watt'],
    svg: makeSvgShell(
      'Industrial & Technological Revolutions Comparison',
      'Primary Energy Sources, Key Inventions & Economic Transformations',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="40" y="95" width="210" height="215" rx="12" fill="#ffffff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="145" y="122" text-anchor="middle" font-size="13" font-weight="700" fill="#1e1b4b">First Industrial (1760–1840)</text>
         <line x1="60" y1="134" x2="230" y2="134" stroke="#e2e8f0"/>
         <text x="58" y="158" font-size="11" font-weight="700" fill="#4f46e5">Power:</text>
         <text x="106" y="158" font-size="11" fill="#334155">Coal &amp; Steam Engine</text>
         <text x="58" y="182" font-size="11" font-weight="700" fill="#4f46e5">Core Tech:</text>
         <text x="58" y="200" font-size="11" fill="#334155">Spinning Jenny, Power Loom,</text>
         <text x="58" y="216" font-size="11" fill="#334155">Watt Separate Condenser</text>
         <text x="58" y="244" font-size="11" font-weight="700" fill="#4f46e5">Impact:</text>
         <text x="58" y="262" font-size="11" fill="#334155">Factory system &amp; urbanization</text>
         <text x="58" y="278" font-size="11" fill="#334155">starting in Great Britain</text>

         <rect x="275" y="95" width="210" height="215" rx="12" fill="#ffffff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="380" y="122" text-anchor="middle" font-size="13" font-weight="700" fill="#0c4a6e">Second Industrial (1870–1914)</text>
         <line x1="295" y1="134" x2="465" y2="134" stroke="#e2e8f0"/>
         <text x="293" y="158" font-size="11" font-weight="700" fill="#0284c7">Power:</text>
         <text x="341" y="158" font-size="11" fill="#334155">Electricity &amp; Petroleum</text>
         <text x="293" y="182" font-size="11" font-weight="700" fill="#0284c7">Core Tech:</text>
         <text x="293" y="200" font-size="11" fill="#334155">Bessemer Steel, Telegraph,</text>
         <text x="293" y="216" font-size="11" fill="#334155">Assembly Line Mass Production</text>
         <text x="293" y="244" font-size="11" font-weight="700" fill="#0284c7">Impact:</text>
         <text x="293" y="262" font-size="11" fill="#334155">Global rail/telecommunications</text>
         <text x="293" y="278" font-size="11" fill="#334155">&amp; modern corporate scale</text>

         <rect x="510" y="95" width="210" height="215" rx="12" fill="#ffffff" stroke="#059669" stroke-width="1.5"/>
         <text x="615" y="122" text-anchor="middle" font-size="13" font-weight="700" fill="#065f46">Third / Digital (1960s–2000s)</text>
         <line x1="530" y1="134" x2="700" y2="134" stroke="#e2e8f0"/>
         <text x="528" y="158" font-size="11" font-weight="700" fill="#059669">Power:</text>
         <text x="576" y="158" font-size="11" fill="#334155">Semiconductors &amp; Grid</text>
         <text x="528" y="182" font-size="11" font-weight="700" fill="#059669">Core Tech:</text>
         <text x="528" y="200" font-size="11" fill="#334155">Microprocessors, PLCs,</text>
         <text x="528" y="216" font-size="11" fill="#334155">ARPANET / World Wide Web</text>
         <text x="528" y="244" font-size="11" font-weight="700" fill="#059669">Impact:</text>
         <text x="528" y="262" font-size="11" fill="#334155">Automated workflows &amp;</text>
         <text x="528" y="278" font-size="11" fill="#334155">information economy</text>
       </g>`,
    ),
  },

  // ==================== DATA STRUCTURES (4 SVGs) ====================
  {
    filename: 'ds-bst-inorder.svg',
    categoryKey: 'Data Structures',
    keywordHints: ['traversal', 'binary search tree', 'bst', 'sorted'],
    svg: makeSvgShell(
      'Binary Search Tree (BST) Structure & In-Order Traversal',
      'Left Subtree < Root < Right Subtree => Sorted Sequence: 20, 30, 40, 50, 60, 70, 80',
      `<g stroke="#64748b" stroke-width="2">
         <line x1="380" y1="120" x2="230" y2="195"/>
         <line x1="380" y1="120" x2="530" y2="195"/>
         <line x1="230" y1="195" x2="145" y2="275"/>
         <line x1="230" y1="195" x2="315" y2="275"/>
         <line x1="530" y1="195" x2="445" y2="275"/>
         <line x1="530" y1="195" x2="615" y2="275"/>
       </g>
       <g font-family="Inter,Segoe UI,Arial,sans-serif" font-weight="700" font-size="14" text-anchor="middle">
         <circle cx="380" cy="120" r="24" fill="#4f46e5"/>
         <text x="380" y="125" fill="#ffffff">50</text>
         <circle cx="230" cy="195" r="22" fill="#ffffff" stroke="#4f46e5" stroke-width="2"/>
         <text x="230" y="200" fill="#1e1b4b">30</text>
         <circle cx="530" cy="195" r="22" fill="#ffffff" stroke="#4f46e5" stroke-width="2"/>
         <text x="530" y="200" fill="#1e1b4b">70</text>
         <circle cx="145" cy="275" r="20" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
         <text x="145" y="280" fill="#065f46">20</text>
         <circle cx="315" cy="275" r="20" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
         <text x="315" y="280" fill="#065f46">40</text>
         <circle cx="445" cy="275" r="20" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
         <text x="445" y="280" fill="#065f46">60</text>
         <circle cx="615" cy="275" r="20" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
         <text x="615" y="280" fill="#065f46">80</text>
       </g>
       <rect x="240" y="314" width="280" height="28" rx="8" fill="#ffffff" stroke="#cbd5e1"/>
       <text x="380" y="332" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11.5" font-weight="600" fill="#334155">In-Order (L - N - R): 20 → 30 → 40 → 50 → 60 → 70 → 80</text>`,
    ),
  },
  {
    filename: 'ds-min-heap-array.svg',
    categoryKey: 'Data Structures',
    keywordHints: ['min-heap', 'heap', '0-indexed', 'left child'],
    svg: makeSvgShell(
      '0-Indexed Binary Min-Heap & Array Representation',
      'Parent(i) = floor((i-1)/2)  |  Left(i) = 2i + 1  |  Right(i) = 2i + 2',
      `<g stroke="#64748b" stroke-width="2">
         <line x1="210" y1="115" x2="130" y2="185"/>
         <line x1="210" y1="115" x2="290" y2="185"/>
         <line x1="130" y1="185" x2="85" y2="255"/>
         <line x1="130" y1="185" x2="175" y2="255"/>
       </g>
       <g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <circle cx="210" cy="115" r="22" fill="#4f46e5"/><text x="210" y="120" font-size="13" font-weight="700" fill="#fff">4</text>
         <text x="245" y="110" font-size="10" fill="#475569">i=0</text>
         <circle cx="130" cy="185" r="21" fill="#fff" stroke="#4f46e5" stroke-width="2"/><text x="130" y="190" font-size="13" font-weight="700" fill="#1e1b4b">9</text>
         <text x="95" y="180" font-size="10" fill="#475569">i=1</text>
         <circle cx="290" cy="185" r="21" fill="#fff" stroke="#4f46e5" stroke-width="2"/><text x="290" y="190" font-size="13" font-weight="700" fill="#1e1b4b">12</text>
         <text x="325" y="180" font-size="10" fill="#475569">i=2</text>
         <circle cx="85" cy="255" r="19" fill="#ecfdf5" stroke="#059669" stroke-width="2"/><text x="85" y="260" font-size="12" font-weight="700" fill="#065f46">18</text>
         <text x="52" y="255" font-size="10" fill="#475569">i=3</text>
         <circle cx="175" cy="255" r="19" fill="#ecfdf5" stroke="#059669" stroke-width="2"/><text x="175" y="260" font-size="12" font-weight="700" fill="#065f46">25</text>
         <text x="208" y="255" font-size="10" fill="#475569">i=4</text>
       </g>
       <rect x="385" y="125" width="335" height="145" rx="12" fill="#ffffff" stroke="#cbd5e1"/>
       <text x="552" y="150" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="12" font-weight="700" fill="#1e1b4b">Contiguous Array Storage</text>
       <g transform="translate(412,172)" font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="0" y="0" width="54" height="44" fill="#eef2ff" stroke="#4f46e5"/><text x="27" y="27" font-weight="700" fill="#1e1b4b">4</text><text x="27" y="62" font-size="10" fill="#64748b">[0]</text>
         <rect x="54" y="0" width="54" height="44" fill="#fff" stroke="#64748b"/><text x="81" y="27" font-weight="700" fill="#1e1b4b">9</text><text x="81" y="62" font-size="10" fill="#64748b">[1]</text>
         <rect x="108" y="0" width="54" height="44" fill="#fff" stroke="#64748b"/><text x="135" y="27" font-weight="700" fill="#1e1b4b">12</text><text x="135" y="62" font-size="10" fill="#64748b">[2]</text>
         <rect x="162" y="0" width="54" height="44" fill="#ecfdf5" stroke="#059669"/><text x="189" y="27" font-weight="700" fill="#065f46">18</text><text x="189" y="62" font-size="10" fill="#64748b">[3]</text>
         <rect x="216" y="0" width="54" height="44" fill="#ecfdf5" stroke="#059669"/><text x="243" y="27" font-weight="700" fill="#065f46">25</text><text x="243" y="62" font-size="10" fill="#64748b">[4]</text>
       </g>`,
    ),
  },
  {
    filename: 'ds-dijkstra-graph.svg',
    categoryKey: 'Data Structures',
    keywordHints: ['dijkstra', 'shortest path', 'weighted graph'],
    svg: makeSvgShell(
      'Single-Source Shortest Path (Non-Negative Weighted Graph)',
      'Greedy Edge Relaxation via Priority Queue: dist[v] = min(dist[v], dist[u] + w(u,v))',
      `<g stroke="#475569" stroke-width="2" marker-end="url(#arrowSlate)">
         <line x1="138" y1="190" x2="296" y2="125"/>
         <line x1="138" y1="205" x2="296" y2="265"/>
         <line x1="320" y1="142" x2="320" y2="242"/>
         <line x1="344" y1="120" x2="528" y2="178"/>
         <line x1="344" y1="268" x2="528" y2="205"/>
       </g>
       <g font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11.5" font-weight="700" fill="#4f46e5">
         <text x="208" y="146">w = 2</text>
         <text x="208" y="255">w = 6</text>
         <text x="330" y="196">w = 1</text>
         <text x="440" y="138">w = 5</text>
         <text x="440" y="255">w = 2</text>
       </g>
       <g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle" font-weight="700">
         <circle cx="115" cy="195" r="24" fill="#4f46e5"/><text x="115" y="200" fill="#fff">S (0)</text>
         <circle cx="320" cy="118" r="24" fill="#fff" stroke="#4f46e5" stroke-width="2"/><text x="320" y="123" fill="#1e1b4b">A (2)</text>
         <circle cx="320" cy="270" r="24" fill="#fff" stroke="#059669" stroke-width="2"/><text x="320" y="275" fill="#065f46">B (3)</text>
         <circle cx="555" cy="190" r="26" fill="#ecfdf5" stroke="#059669" stroke-width="2.5"/><text x="555" y="195" fill="#065f46">C (5)</text>
       </g>
       <text x="380" y="330" text-anchor="middle" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="11.5" fill="#334155">Optimal Path S → A → B → C yields total cost 2 + 1 + 2 = 5</text>`,
    ),
  },
  {
    filename: 'ds-fenwick-bit.svg',
    categoryKey: 'Data Structures',
    keywordHints: ['fenwick', 'binary indexed', 'prefix sum', 'i & -i'],
    svg: makeSvgShell(
      'Fenwick Tree (Binary Indexed Tree) Responsibility Ranges',
      'Bit Isolation (i & -i) Determines Prefix Range Length for Index i',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="65" y="100" width="630" height="205" rx="12" fill="#ffffff" stroke="#cbd5e1"/>
         <g transform="translate(95,128)">
           <text x="0" y="16" font-size="11" font-weight="700" fill="#475569">Index (1..8)</text>
           <rect x="110" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="139" y="18" text-anchor="middle" font-size="11" font-weight="700">1 (0001)</text>
           <rect x="174" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="203" y="18" text-anchor="middle" font-size="11" font-weight="700">2 (0010)</text>
           <rect x="238" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="267" y="18" text-anchor="middle" font-size="11" font-weight="700">3 (0011)</text>
           <rect x="302" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="331" y="18" text-anchor="middle" font-size="11" font-weight="700">4 (0100)</text>
           <rect x="366" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="395" y="18" text-anchor="middle" font-size="11" font-weight="700">5 (0101)</text>
           <rect x="430" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="459" y="18" text-anchor="middle" font-size="11" font-weight="700">6 (0110)</text>
           <rect x="494" y="0" width="58" height="28" fill="#eef2ff" stroke="#6366f1"/><text x="523" y="18" text-anchor="middle" font-size="11" font-weight="700">7 (0111)</text>

           <rect x="110" y="48" width="58" height="20" rx="4" fill="#4f46e5"/><text x="139" y="62" text-anchor="middle" font-size="10" fill="#fff">len 1</text>
           <rect x="110" y="76" width="122" height="20" rx="4" fill="#0284c7"/><text x="171" y="90" text-anchor="middle" font-size="10" fill="#fff">BIT[2]: len = (2 &amp; -2) = 2</text>
           <rect x="238" y="48" width="58" height="20" rx="4" fill="#4f46e5"/><text x="267" y="62" text-anchor="middle" font-size="10" fill="#fff">len 1</text>
           <rect x="110" y="104" width="250" height="20" rx="4" fill="#059669"/><text x="235" y="118" text-anchor="middle" font-size="10" fill="#fff">BIT[4]: len = (4 &amp; -4) = 4</text>
           <rect x="366" y="48" width="58" height="20" rx="4" fill="#4f46e5"/><text x="395" y="62" text-anchor="middle" font-size="10" fill="#fff">len 1</text>
           <rect x="366" y="76" width="122" height="20" rx="4" fill="#0284c7"/><text x="427" y="90" text-anchor="middle" font-size="10" fill="#fff">BIT[6]: len = 2</text>
           <rect x="494" y="48" width="58" height="20" rx="4" fill="#4f46e5"/><text x="523" y="62" text-anchor="middle" font-size="10" fill="#fff">len 1</text>
         </g>
       </g>`,
    ),
  },

  // ==================== DATABASE SYSTEMS (4 SVGs) ====================
  {
    filename: 'db-bplus-tree.svg',
    categoryKey: 'Database Systems',
    keywordHints: ['b+ tree', 'b+ trees', 'index', 'range'],
    svg: makeSvgShell(
      'B+ Tree Disk Index Architecture',
      'High Fan-Out Internal Routing Nodes & Linked Sequential Leaf Pages',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="305" y="95" width="150" height="36" rx="8" fill="#4f46e5"/>
         <text x="380" y="118" font-size="12" font-weight="700" fill="#ffffff">Root: [ 25 | 60 ]</text>

         <line x1="340" y1="131" x2="175" y2="178" stroke="#475569" stroke-width="1.8" marker-end="url(#arrowSlate)"/>
         <line x1="380" y1="131" x2="380" y2="178" stroke="#475569" stroke-width="1.8" marker-end="url(#arrowSlate)"/>
         <line x1="420" y1="131" x2="585" y2="178" stroke="#475569" stroke-width="1.8" marker-end="url(#arrowSlate)"/>

         <rect x="85" y="182" width="180" height="44" rx="8" fill="#ffffff" stroke="#059669" stroke-width="2"/>
         <text x="175" y="202" font-size="11" font-weight="700" fill="#065f46">Leaf Page 1</text>
         <text x="175" y="218" font-size="10.5" fill="#334155">[ 5, 12, 19 ] → row ptrs</text>

         <rect x="290" y="182" width="180" height="44" rx="8" fill="#ffffff" stroke="#059669" stroke-width="2"/>
         <text x="380" y="202" font-size="11" font-weight="700" fill="#065f46">Leaf Page 2</text>
         <text x="380" y="218" font-size="10.5" fill="#334155">[ 25, 38, 49 ] → row ptrs</text>

         <rect x="495" y="182" width="180" height="44" rx="8" fill="#ffffff" stroke="#059669" stroke-width="2"/>
         <text x="585" y="202" font-size="11" font-weight="700" fill="#065f46">Leaf Page 3</text>
         <text x="585" y="218" font-size="10.5" fill="#334155">[ 60, 74, 91 ] → row ptrs</text>

         <line x1="265" y1="204" x2="288" y2="204" stroke="#4f46e5" stroke-width="2.5" marker-end="url(#arrow)"/>
         <line x1="470" y1="204" x2="493" y2="204" stroke="#4f46e5" stroke-width="2.5" marker-end="url(#arrow)"/>

         <rect x="130" y="262" width="500" height="44" rx="10" fill="#eef2ff" stroke="#c7d2fe"/>
         <text x="380" y="282" font-size="11.5" font-weight="700" fill="#1e1b4b">Doubly Linked Leaf Chain Accelerates Range Queries</text>
         <text x="380" y="298" font-size="10.5" fill="#475569">Example: WHERE key BETWEEN 18 AND 65 traverses Leaf 1 → Leaf 2 → Leaf 3 sequentially</text>
       </g>`,
    ),
  },
  {
    filename: 'db-3nf-normalization.svg',
    categoryKey: 'Database Systems',
    keywordHints: ['normal form', '3nf', 'transitive', 'functional dependencies', 'candidate key'],
    svg: makeSvgShell(
      'Third Normal Form (3NF) Transitive Dependency Removal',
      'Decomposing R(A, B, C) with A → B and B → C into Lossless 3NF Relations',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="45" y="105" width="265" height="175" rx="12" fill="#fff1f2" stroke="#f43f5e" stroke-width="1.5"/>
         <text x="177" y="132" text-anchor="middle" font-size="12.5" font-weight="700" fill="#9f1239">2NF Table (Transitive Dependency)</text>
         <text x="70" y="164" font-size="11.5" fill="#334155">Student_ID (PK) → Dept_ID</text>
         <text x="70" y="188" font-size="11.5" fill="#334155">Dept_ID → Dept_Building</text>
         <text x="70" y="220" font-size="11" font-weight="600" fill="#be123c">Problem: Non-key Dept_Building</text>
         <text x="70" y="238" font-size="11" fill="#be123c">depends transitively on Student_ID</text>

         <line x1="320" y1="192" x2="395" y2="192" stroke="#4f46e5" stroke-width="3" marker-end="url(#arrow)"/>

         <rect x="410" y="95" width="305" height="90" rx="12" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
         <text x="562" y="122" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">Students (3NF)</text>
         <text x="562" y="148" text-anchor="middle" font-size="11.5" fill="#334155">student_id (PK) | full_name | dept_id (FK)</text>

         <rect x="410" y="202" width="305" height="90" rx="12" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
         <text x="562" y="229" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">Departments (3NF)</text>
         <text x="562" y="255" text-anchor="middle" font-size="11.5" fill="#334155">dept_id (PK) | dept_name | dept_building</text>
       </g>`,
    ),
  },
  {
    filename: 'db-mvcc-snapshots.svg',
    categoryKey: 'Database Systems',
    keywordHints: ['mvcc', 'snapshot', 'isolation', 'write skew', 'phantom'],
    svg: makeSvgShell(
      'PostgreSQL MVCC Multi-Version Snapshot Isolation',
      'Readers Read Consistent Tuple Versions (xmin/xmax) Without Blocking Writers',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="55" y="100" width="215" height="190" rx="12" fill="#ffffff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="162" y="126" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">Reader Tx (Snapshot @100)</text>
         <text x="72" y="156" font-size="11" fill="#334155">• Sees tuple versions where</text>
         <text x="72" y="174" font-size="11" fill="#334155">  xmin ≤ 100 and xmax &gt; 100</text>
         <text x="72" y="206" font-size="11" font-weight="600" fill="#059669">✓ Zero read locks acquired</text>
         <text x="72" y="226" font-size="11" font-weight="600" fill="#059669">✓ Never blocks concurrent write</text>

         <rect x="305" y="100" width="400" height="190" rx="12" fill="#ffffff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="505" y="126" text-anchor="middle" font-size="12" font-weight="700" fill="#1e1b4b">Heap Page Tuple Version Chain</text>
         <rect x="330" y="148" width="350" height="46" rx="8" fill="#ecfdf5" stroke="#10b981"/>
         <text x="345" y="168" font-size="11" font-weight="700" fill="#065f46">v1: balance = $500</text>
         <text x="345" y="184" font-size="10.5" fill="#475569">xmin = 85 | xmax = 104 (visible to Snapshot @100)</text>

         <rect x="330" y="212" width="350" height="46" rx="8" fill="#eef2ff" stroke="#6366f1"/>
         <text x="345" y="232" font-size="11" font-weight="700" fill="#312e81">v2: balance = $750 (Writer Tx 104)</text>
         <text x="345" y="248" font-size="10.5" fill="#475569">xmin = 104 | xmax = ∞ (visible after Tx 104 commits)</text>
       </g>`,
    ),
  },
  {
    filename: 'db-strict-2pl.svg',
    categoryKey: 'Database Systems',
    keywordHints: ['two-phase locking', 'strict 2pl', 'wal', 'write-ahead', 'acid'],
    svg: makeSvgShell(
      'Strict Two-Phase Locking (Strict 2PL) Lock Lifecycle',
      'Exclusive (X) Locks Held Until Commit or Abort to Prevent Cascading Aborts',
      `<line x1="60" y1="245" x2="700" y2="245" stroke="#475569" stroke-width="2" marker-end="url(#arrowSlate)"/>
       <path d="M 85 245 L 250 115 L 555 115 L 555 245" fill="none" stroke="#4f46e5" stroke-width="3"/>
       <line x1="555" y1="90" x2="555" y2="260" stroke="#e11d48" stroke-width="2" stroke-dasharray="5 4"/>
       <g font-family="Inter,Segoe UI,Arial,sans-serif">
         <text x="165" y="150" font-size="11.5" font-weight="700" fill="#4f46e5">Growing Phase</text>
         <text x="165" y="168" font-size="10.5" fill="#475569">Acquire S &amp; X locks</text>
         <text x="405" y="102" text-anchor="middle" font-size="11.5" font-weight="700" fill="#1e1b4b">Hold All Exclusive (X) Locks</text>
         <text x="565" y="102" font-size="12" font-weight="700" fill="#be123c">COMMIT / ABORT</text>
         <text x="565" y="122" font-size="10.5" fill="#be123c">Release all X-locks atomically</text>
         <text x="380" y="280" text-anchor="middle" font-size="11.5" fill="#334155">Time →  No dirty data written by Tx can be read until Commit + WAL flush completes</text>
       </g>`,
    ),
  },

  // ==================== OPERATING SYSTEMS (4 SVGs) ====================
  {
    filename: 'os-process-threads.svg',
    categoryKey: 'Operating Systems',
    keywordHints: ['thread', 'process control block', 'pcb', 'heap', 'stack'],
    svg: makeSvgShell(
      'Process Address Space vs Multi-Threaded Memory Layout',
      'Threads Share Code, Heap & File Descriptors While Maintaining Private Stacks & Registers',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="65" y="88" width="630" height="235" rx="14" fill="#ffffff" stroke="#4f46e5" stroke-width="2"/>
         <text x="380" y="112" text-anchor="middle" font-size="13" font-weight="700" fill="#1e1b4b">Single Process Container</text>

         <rect x="95" y="128" width="260" height="170" rx="10" fill="#eef2ff" stroke="#6366f1"/>
         <text x="225" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#312e81">Shared Across All Threads</text>
         <rect x="115" y="168" width="220" height="32" rx="6" fill="#fff" stroke="#c7d2fe"/><text x="225" y="188" text-anchor="middle" font-size="11" fill="#334155">Code Segment (.text)</text>
         <rect x="115" y="208" width="220" height="32" rx="6" fill="#fff" stroke="#c7d2fe"/><text x="225" y="228" text-anchor="middle" font-size="11" fill="#334155">Global Data &amp; Heap Memory</text>
         <rect x="115" y="248" width="220" height="32" rx="6" fill="#fff" stroke="#c7d2fe"/><text x="225" y="268" text-anchor="middle" font-size="11" fill="#334155">Open File Descriptors &amp; PCB</text>

         <rect x="390" y="128" width="130" height="170" rx="10" fill="#ecfdf5" stroke="#059669"/>
         <text x="455" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">Thread 1</text>
         <rect x="405" y="172" width="100" height="44" rx="6" fill="#fff" stroke="#6ee7b7"/><text x="455" y="198" text-anchor="middle" font-size="11">Private Stack</text>
         <rect x="405" y="228" width="100" height="44" rx="6" fill="#fff" stroke="#6ee7b7"/><text x="455" y="254" text-anchor="middle" font-size="11">Registers &amp; PC</text>

         <rect x="540" y="128" width="130" height="170" rx="10" fill="#ecfdf5" stroke="#059669"/>
         <text x="605" y="152" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">Thread 2</text>
         <rect x="555" y="172" width="100" height="44" rx="6" fill="#fff" stroke="#6ee7b7"/><text x="605" y="198" text-anchor="middle" font-size="11">Private Stack</text>
         <rect x="555" y="228" width="100" height="44" rx="6" fill="#fff" stroke="#6ee7b7"/><text x="605" y="254" text-anchor="middle" font-size="11">Registers &amp; PC</text>
       </g>`,
    ),
  },
  {
    filename: 'os-tlb-paging.svg',
    categoryKey: 'Operating Systems',
    keywordHints: ['tlb', 'page table', 'virtual', 'translation', 'thrashing', 'belady'],
    svg: makeSvgShell(
      'Virtual-to-Physical Address Translation with TLB',
      'MMU Fast-Path Lookup via Translation Lookaside Buffer (TLB)',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="45" y="140" width="135" height="60" rx="10" fill="#4f46e5"/>
         <text x="112" y="166" font-size="12" font-weight="700" fill="#fff">CPU Virtual Addr</text>
         <text x="112" y="184" font-size="10.5" fill="#e0e7ff">[ VPN | Offset ]</text>

         <line x1="180" y1="170" x2="225" y2="170" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="230" y="130" width="135" height="80" rx="10" fill="#fff" stroke="#0284c7" stroke-width="2"/>
         <text x="297" y="162" font-size="12.5" font-weight="700" fill="#0369a1">TLB Cache</text>
         <text x="297" y="182" font-size="10.5" fill="#475569">Associative Lookup</text>

         <line x1="365" y1="152" x2="535" y2="152" stroke="#059669" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="450" y="144" font-size="11" font-weight="700" fill="#059669">TLB Hit (Fast)</text>

         <line x1="297" y1="210" x2="297" y2="255" stroke="#d97706" stroke-width="2" marker-end="url(#arrowSlate)"/>
         <text x="348" y="238" font-size="10.5" font-weight="700" fill="#b45309">TLB Miss</text>

         <rect x="230" y="260" width="180" height="50" rx="10" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/>
         <text x="320" y="282" font-size="11.5" font-weight="700" fill="#92400e">RAM Page Table Walk</text>
         <text x="320" y="298" font-size="10" fill="#78350f">Fetches Frame Number &amp; updates TLB</text>

         <line x1="410" y1="285" x2="605" y2="208" stroke="#d97706" stroke-width="2" marker-end="url(#arrowSlate)"/>

         <rect x="540" y="135" width="170" height="70" rx="10" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
         <text x="625" y="165" font-size="12" font-weight="700" fill="#065f46">Physical RAM Addr</text>
         <text x="625" y="185" font-size="10.5" fill="#334155">[ Frame # | Offset ]</text>
       </g>`,
    ),
  },
  {
    filename: 'os-deadlock-coffman.svg',
    categoryKey: 'Operating Systems',
    keywordHints: ['deadlock', 'coffman', 'banker', 'safe', 'priority inheritance'],
    svg: makeSvgShell(
      'Resource Allocation Graph & Circular Wait Deadlock',
      'Four Simultaneous Coffman Conditions: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <circle cx="215" cy="185" r="34" fill="#4f46e5"/>
         <text x="215" y="190" font-size="14" font-weight="700" fill="#fff">P1</text>

         <circle cx="545" cy="185" r="34" fill="#4f46e5"/>
         <text x="545" y="190" font-size="14" font-weight="700" fill="#fff">P2</text>

         <rect x="335" y="95" width="90" height="54" rx="8" fill="#fff" stroke="#e11d48" stroke-width="2"/>
         <text x="380" y="126" font-size="13" font-weight="700" fill="#be123c">Mutex R1</text>

         <rect x="335" y="230" width="90" height="54" rx="8" fill="#fff" stroke="#e11d48" stroke-width="2"/>
         <text x="380" y="261" font-size="13" font-weight="700" fill="#be123c">Mutex R2</text>

         <line x1="335" y1="122" x2="245" y2="165" stroke="#059669" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="275" y="130" font-size="10.5" font-weight="700" fill="#059669">Held by P1</text>

         <line x1="245" y1="205" x2="332" y2="255" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arrowSlate)"/>
         <text x="265" y="248" font-size="10.5" font-weight="700" fill="#be123c">Requests</text>

         <line x1="425" y1="257" x2="515" y2="205" stroke="#059669" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="492" y="248" font-size="10.5" font-weight="700" fill="#059669">Held by P2</text>

         <line x1="515" y1="165" x2="428" y2="122" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arrowSlate)"/>
         <text x="492" y="130" font-size="10.5" font-weight="700" fill="#be123c">Requests</text>

         <text x="380" y="325" font-size="11.5" font-weight="600" fill="#334155">Cycle P1 → R2 → P2 → R1 → P1 guarantees Deadlock under Single-Instance Resources</text>
       </g>`,
    ),
  },
  {
    filename: 'os-cow-fork.svg',
    categoryKey: 'Operating Systems',
    keywordHints: ['fork', 'copy-on-write', 'cow', 'scheduling', 'sjf'],
    svg: makeSvgShell(
      'UNIX fork() with Copy-on-Write (COW) Virtual Pages',
      'Shared Read-Only Frames Until Either Process Attempts a Memory Write',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="55" y="105" width="165" height="80" rx="10" fill="#ffffff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="137" y="132" text-anchor="middle" font-size="12" font-weight="700" fill="#1e1b4b">Parent Process</text>
         <text x="137" y="156" text-anchor="middle" font-size="11" fill="#475569">Page A (RO) → Frame #12</text>

         <rect x="55" y="210" width="165" height="80" rx="10" fill="#ffffff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="137" y="237" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">Child Process</text>
         <text x="137" y="261" text-anchor="middle" font-size="11" fill="#475569">Page A (RO) → Frame #12</text>

         <line x1="220" y1="145" x2="310" y2="178" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>
         <line x1="220" y1="250" x2="310" y2="212" stroke="#0284c7" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="315" y="160" width="135" height="70" rx="10" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="382" y="190" text-anchor="middle" font-size="12" font-weight="700" fill="#1e1b4b">Physical Frame #12</text>
         <text x="382" y="210" text-anchor="middle" font-size="10.5" fill="#475569">Initially Shared (RO)</text>

         <line x1="450" y1="195" x2="520" y2="195" stroke="#d97706" stroke-width="2.5" marker-end="url(#arrowSlate)"/>
         <text x="485" y="182" text-anchor="middle" font-size="10" font-weight="700" fill="#b45309">Write Fault</text>

         <rect x="525" y="145" width="185" height="100" rx="10" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
         <text x="617" y="175" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">New Frame #47</text>
         <text x="617" y="197" text-anchor="middle" font-size="10.5" fill="#334155">Kernel duplicates Frame #12</text>
         <text x="617" y="215" text-anchor="middle" font-size="10.5" fill="#334155">only for writing process (RW)</text>
       </g>`,
    ),
  },

  // ==================== COMPUTER NETWORKS (4 SVGs) ====================
  {
    filename: 'net-tcp-handshake.svg',
    categoryKey: 'Computer Networks',
    keywordHints: ['handshake', 'syn', 'tcp', 'three-way'],
    svg: makeSvgShell(
      'TCP Three-Way Connection Establishment Handshake',
      'Synchronizing Initial Sequence Numbers (ISN) Before Full-Duplex Data Transfer',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="120" y="88" width="120" height="36" rx="8" fill="#4f46e5"/>
         <text x="180" y="111" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">Client</text>
         <line x1="180" y1="124" x2="180" y2="320" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4"/>

         <rect x="520" y="88" width="120" height="36" rx="8" fill="#0284c7"/>
         <text x="580" y="111" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">Server</text>
         <line x1="580" y1="124" x2="580" y2="320" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4"/>

         <line x1="185" y1="150" x2="572" y2="185" stroke="#4f46e5" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="380" y="154" text-anchor="middle" font-size="12" font-weight="700" fill="#312e81">1. SYN (seq = x)</text>

         <line x1="575" y1="210" x2="188" y2="245" stroke="#0284c7" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="380" y="216" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">2. SYN-ACK (seq = y, ack = x + 1)</text>

         <line x1="185" y1="270" x2="572" y2="305" stroke="#059669" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="380" y="276" text-anchor="middle" font-size="12" font-weight="700" fill="#065f46">3. ACK (ack = y + 1) → ESTABLISHED</text>
       </g>`,
    ),
  },
  {
    filename: 'net-cidr-subnet.svg',
    categoryKey: 'Computer Networks',
    keywordHints: ['/26', 'subnet', 'ipv4', 'arp', 'ttl'],
    svg: makeSvgShell(
      'IPv4 CIDR /26 Subnet Bit Layout',
      '32-Bit IPv4 Address Partitioned into 26 Network Bits & 6 Host Bits',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="65" y="120" width="465" height="65" rx="8" fill="#4f46e5"/>
         <text x="297" y="148" font-size="14" font-weight="700" fill="#fff">26 Network Prefix Bits</text>
         <text x="297" y="168" font-size="11.5" fill="#e0e7ff">Subnet Mask: 255.255.255.192</text>

         <rect x="535" y="120" width="160" height="65" rx="8" fill="#059669"/>
         <text x="615" y="148" font-size="14" font-weight="700" fill="#fff">6 Host Bits</text>
         <text x="615" y="168" font-size="11.5" fill="#d1fae5">2⁶ = 64 addresses</text>

         <rect x="65" y="215" width="630" height="90" rx="12" fill="#ffffff" stroke="#cbd5e1"/>
         <text x="380" y="245" font-size="12.5" font-weight="700" fill="#1e1b4b">Usable Host Calculation: 2^(32 - 26) - 2 = 62 Usable Hosts</text>
         <text x="380" y="270" font-size="11.5" fill="#475569">Reserved: 1 Network Address (all host bits 0) + 1 Broadcast Address (all host bits 1)</text>
       </g>`,
    ),
  },
  {
    filename: 'net-tcp-slow-start.svg',
    categoryKey: 'Computer Networks',
    keywordHints: ['congestion', 'slow start', 'cwnd', 'bdp', 'receive window'],
    svg: makeSvgShell(
      'TCP Congestion Control: Slow Start vs Congestion Avoidance',
      'Exponential Window Doubling (1, 2, 4, 8...) Until Reaching ssthresh, Then Linear Additive Increase',
      `<line x1="80" y1="290" x2="700" y2="290" stroke="#475569" stroke-width="2" marker-end="url(#arrowSlate)"/>
       <line x1="80" y1="290" x2="80" y2="95" stroke="#475569" stroke-width="2" marker-end="url(#arrowSlate)"/>
       <line x1="80" y1="185" x2="680" y2="185" stroke="#d97706" stroke-width="2" stroke-dasharray="6 4"/>
       <path d="M 80 285 Q 210 278 265 185 L 620 115" fill="none" stroke="#4f46e5" stroke-width="3.5"/>
       <g font-family="Inter,Segoe UI,Arial,sans-serif">
         <text x="610" y="176" font-size="11.5" font-weight="700" fill="#b45309">ssthresh</text>
         <text x="195" y="235" font-size="11.5" font-weight="700" fill="#4f46e5">Slow Start (2× / RTT)</text>
         <text x="455" y="130" font-size="11.5" font-weight="700" fill="#059669">Congestion Avoidance (+1 MSS / RTT)</text>
         <text x="390" y="325" text-anchor="middle" font-size="11.5" fill="#334155">Transmission Rounds (RTTs)</text>
       </g>`,
    ),
  },
  {
    filename: 'net-http3-quic.svg',
    categoryKey: 'Computer Networks',
    keywordHints: ['http/3', 'quic', 'udp', 'bgp', 'https'],
    svg: makeSvgShell(
      'HTTP/2 over TCP vs HTTP/3 over QUIC (UDP)',
      'Eliminating Transport-Level Head-of-Line (HoL) Blocking & Combining TLS 1.3 Handshake',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="55" y="100" width="300" height="205" rx="12" fill="#fff1f2" stroke="#f43f5e" stroke-width="1.5"/>
         <text x="205" y="128" text-anchor="middle" font-size="13" font-weight="700" fill="#9f1239">HTTP/2 + TCP + TLS</text>
         <rect x="85" y="148" width="240" height="36" rx="6" fill="#fff" stroke="#fda4af"/><text x="205" y="170" text-anchor="middle" font-size="11">Stream 1, 2, 3 Multiplexed</text>
         <rect x="85" y="196" width="240" height="44" rx="6" fill="#ffe4e6" stroke="#f43f5e"/><text x="205" y="218" text-anchor="middle" font-size="11" font-weight="700" fill="#be123c">Single Ordered TCP Stream</text><text x="205" y="233" text-anchor="middle" font-size="10" fill="#9f1239">1 lost packet stalls ALL streams (HoL)</text>

         <rect x="405" y="100" width="300" height="205" rx="12" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
         <text x="555" y="128" text-anchor="middle" font-size="13" font-weight="700" fill="#065f46">HTTP/3 + QUIC (UDP + TLS 1.3)</text>
         <rect x="430" y="148" width="74" height="42" rx="6" fill="#fff" stroke="#34d399"/><text x="467" y="173" text-anchor="middle" font-size="10.5" font-weight="700">Stream 1</text>
         <rect x="518" y="148" width="74" height="42" rx="6" fill="#fff" stroke="#34d399"/><text x="555" y="173" text-anchor="middle" font-size="10.5" font-weight="700">Stream 2</text>
         <rect x="606" y="148" width="74" height="42" rx="6" fill="#fff" stroke="#34d399"/><text x="643" y="173" text-anchor="middle" font-size="10.5" font-weight="700">Stream 3</text>
         <rect x="430" y="205" width="250" height="44" rx="6" fill="#d1fae5" stroke="#059669"/><text x="555" y="226" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">Independent UDP QUIC Streams</text><text x="555" y="241" text-anchor="middle" font-size="10" fill="#047857">Loss in Stream 1 does not block Stream 2/3</text>
       </g>`,
    ),
  },

  // ==================== FULL-STACK DEVELOPMENT (4 SVGs) ====================
  {
    filename: 'fs-validation-pipeline.svg',
    categoryKey: 'Full-Stack Development',
    keywordHints: ['validationpipe', 'whitelist', 'nestjs', 'patch', 'protectedroute'],
    svg: makeSvgShell(
      'NestJS Request Guard & DTO ValidationPipe Pipeline',
      'Authentication, RBAC Role Enforcement & Whitelist DTO Sanitization',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="40" y="145" width="125" height="68" rx="10" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>
         <text x="102" y="175" font-size="12" font-weight="700" fill="#0f172a">HTTP Request</text>
         <text x="102" y="194" font-size="10" fill="#475569">Bearer JWT + JSON</text>

         <line x1="165" y1="179" x2="195" y2="179" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="200" y="145" width="140" height="68" rx="10" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="270" y="173" font-size="12" font-weight="700" fill="#312e81">JwtAuth + Roles</text>
         <text x="270" y="192" font-size="10" fill="#475569">401 / 403 if unauthorized</text>

         <line x1="340" y1="179" x2="370" y2="179" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="375" y="145" width="165" height="68" rx="10" fill="#ecfeff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="457" y="173" font-size="12" font-weight="700" fill="#0c4a6e">ValidationPipe</text>
         <text x="457" y="192" font-size="10" fill="#475569">whitelist + forbidExtra</text>

         <line x1="540" y1="179" x2="570" y2="179" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>

         <rect x="575" y="145" width="145" height="68" rx="10" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
         <text x="647" y="173" font-size="12" font-weight="700" fill="#065f46">Controller / Tx</text>
         <text x="647" y="192" font-size="10" fill="#475569">Clean Typed DTO</text>
       </g>`,
    ),
  },
  {
    filename: 'fs-jwt-signature.svg',
    categoryKey: 'Full-Stack Development',
    keywordHints: ['jwt', 'bcrypt', 'signature', 'csrf', 'samesite'],
    svg: makeSvgShell(
      'JSON Web Token (JWT) Integrity Verification',
      'HMAC-SHA256 Signature Detects Any Payload Tampering (e.g., Role Escalation)',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif" text-anchor="middle">
         <rect x="55" y="110" width="190" height="82" rx="10" fill="#eef2ff" stroke="#6366f1" stroke-width="1.5"/>
         <text x="150" y="136" font-size="12" font-weight="700" fill="#312e81">1. Header (Base64URL)</text>
         <text x="150" y="160" font-size="11" fill="#334155">{ alg: &quot;HS256&quot;, typ: &quot;JWT&quot; }</text>

         <rect x="280" y="110" width="205" height="82" rx="10" fill="#ecfeff" stroke="#0284c7" stroke-width="1.5"/>
         <text x="382" y="136" font-size="12" font-weight="700" fill="#0369a1">2. Payload Claims</text>
         <text x="382" y="160" font-size="11" fill="#334155">{ sub: uuid, role: &quot;STUDENT&quot; }</text>

         <rect x="520" y="110" width="190" height="82" rx="10" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
         <text x="615" y="136" font-size="12" font-weight="700" fill="#065f46">3. HMAC Signature</text>
         <text x="615" y="160" font-size="11" fill="#334155">HMAC(Header.Payload, Secret)</text>

         <rect x="85" y="232" width="590" height="58" rx="10" fill="#fff1f2" stroke="#f43f5e"/>
         <text x="380" y="256" font-size="12" font-weight="700" fill="#9f1239">Tampering Check: Modifying role → &quot;ADMIN&quot; without JWT_SECRET</text>
         <text x="380" y="275" font-size="11" fill="#be123c">produces a mismatched signature; server rejects request with 401 Unauthorized</text>
       </g>`,
    ),
  },
  {
    filename: 'fs-cors-preflight.svg',
    categoryKey: 'Full-Stack Development',
    keywordHints: ['cors', 'origin', 'access-control', 'useeffect'],
    svg: makeSvgShell(
      'Cross-Origin Resource Sharing (CORS) Browser Security Flow',
      'SPA Origin (localhost:5173) Verified by API Response Headers (localhost:3000)',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="70" y="115" width="190" height="150" rx="12" fill="#ffffff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="165" y="146" text-anchor="middle" font-size="13" font-weight="700" fill="#1e1b4b">React Frontend</text>
         <text x="165" y="168" text-anchor="middle" font-size="11" fill="#475569">http://localhost:5173</text>
         <text x="165" y="205" text-anchor="middle" font-size="10.5" fill="#334155">Sends Origin header</text>
         <text x="165" y="222" text-anchor="middle" font-size="10.5" fill="#334155">+ Authorization: Bearer</text>

         <line x1="265" y1="158" x2="492" y2="158" stroke="#4f46e5" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="378" y="148" text-anchor="middle" font-size="11" font-weight="700" fill="#312e81">OPTIONS / POST Request</text>

         <line x1="495" y1="220" x2="268" y2="220" stroke="#059669" stroke-width="2.5" marker-end="url(#arrow)"/>
         <text x="378" y="208" text-anchor="middle" font-size="11" font-weight="700" fill="#065f46">Access-Control-Allow-Origin</text>

         <rect x="500" y="115" width="190" height="150" rx="12" fill="#ffffff" stroke="#059669" stroke-width="1.5"/>
         <text x="595" y="146" text-anchor="middle" font-size="13" font-weight="700" fill="#065f46">NestJS API</text>
         <text x="595" y="168" text-anchor="middle" font-size="11" fill="#475569">http://localhost:3000</text>
         <text x="595" y="205" text-anchor="middle" font-size="10.5" fill="#334155">app.enableCors({</text>
         <text x="595" y="222" text-anchor="middle" font-size="10.5" fill="#334155">  origin: CORS_ORIGIN</text>
         <text x="595" y="239" text-anchor="middle" font-size="10.5" fill="#334155">})</text>
       </g>`,
    ),
  },
  {
    filename: 'fs-acid-pessimistic-lock.svg',
    categoryKey: 'Full-Stack Development',
    keywordHints: ['pessimistic', 'for update', 'transaction', 'tampering'],
    svg: makeSvgShell(
      'ACID Quiz Submission with Pessimistic Row Locking',
      'Preventing Concurrent Double-Submit Race Conditions via SELECT ... FOR UPDATE',
      `<g font-family="Inter,Segoe UI,Arial,sans-serif">
         <rect x="55" y="102" width="210" height="75" rx="10" fill="#eef2ff" stroke="#4f46e5" stroke-width="1.5"/>
         <text x="160" y="130" text-anchor="middle" font-size="12" font-weight="700" fill="#1e1b4b">Submit Request #1</text>
         <text x="160" y="152" text-anchor="middle" font-size="10.5" fill="#334155">Acquires FOR UPDATE row lock</text>

         <rect x="55" y="205" width="210" height="75" rx="10" fill="#fff1f2" stroke="#f43f5e" stroke-width="1.5"/>
         <text x="160" y="233" text-anchor="middle" font-size="12" font-weight="700" fill="#9f1239">Concurrent Request #2</text>
         <text x="160" y="255" text-anchor="middle" font-size="10.5" fill="#be123c">Waits, then sees submitted_at != null</text>

         <line x1="265" y1="140" x2="345" y2="170" stroke="#4f46e5" stroke-width="2" marker-end="url(#arrow)"/>
         <line x1="265" y1="242" x2="345" y2="212" stroke="#f43f5e" stroke-width="2" marker-end="url(#arrowSlate)"/>

         <rect x="350" y="112" width="355" height="165" rx="12" fill="#ffffff" stroke="#059669" stroke-width="2"/>
         <text x="527" y="140" text-anchor="middle" font-size="12.5" font-weight="700" fill="#065f46">Single Atomic Transaction</text>
         <text x="372" y="170" font-size="11" fill="#334155">1. Lock QuizAttempt row (pessimistic_write)</text>
         <text x="372" y="194" font-size="11" fill="#334155">2. Verify 10s grace buffer &amp; grade answers</text>
         <text x="372" y="218" font-size="11" fill="#334155">3. Insert AuditLog + recalibrate AI difficulty</text>
         <text x="372" y="242" font-size="11" font-weight="700" fill="#059669">4. COMMIT → Request #2 rejected cleanly (400)</text>
       </g>`,
    ),
  },
];

// Curated 10-question History bank + fallback question pools for all CS categories
const QUESTION_POOLS: Record<string, SeedMcq[]> = {
  History: [
    {
      question_text:
        'Referring to the timeline of early Bronze Age civilizations, which two rivers sustained ancient Mesopotamia?',
      declared_difficulty: Difficulty.EASY,
      image_filename: 'history-timeline-eras.svg',
      explanation:
        'Mesopotamia ("land between rivers") developed between the Tigris and Euphrates rivers in modern-day Iraq and Syria.',
      options: [
        { option_text: 'Nile and Jordan', is_correct: false },
        { option_text: 'Tigris and Euphrates', is_correct: true },
        { option_text: 'Indus and Ganges', is_correct: false },
        { option_text: 'Yellow and Yangtze', is_correct: false },
      ],
    },
    {
      question_text:
        'Which 1215 English charter established the principle that even the monarch is subject to the law?',
      declared_difficulty: Difficulty.EASY,
      image_filename: 'history-treaties-sovereignty.svg',
      explanation:
        'Sealed by King John at Runnymede in 1215, Magna Carta placed legal limits on royal authority and laid foundations for due process.',
      options: [
        { option_text: 'Treaty of Utrecht', is_correct: false },
        { option_text: 'Magna Carta', is_correct: true },
        { option_text: 'Edict of Nantes', is_correct: false },
        { option_text: 'Peace of Augsburg', is_correct: false },
      ],
    },
    {
      question_text:
        'Which invention by Johannes Gutenberg around 1440 dramatically accelerated the spread of Renaissance and Reformation ideas across Europe?',
      declared_difficulty: Difficulty.EASY,
      explanation:
        'Gutenberg’s movable-type printing press slashed book production costs and rapidly boosted literacy and pamphlet circulation.',
      options: [
        { option_text: 'Magnetic compass', is_correct: false },
        { option_text: 'Movable-type printing press', is_correct: true },
        { option_text: 'Bessemer converter', is_correct: false },
        { option_text: 'Chronometer', is_correct: false },
      ],
    },
    {
      question_text:
        'Based on the Silk Road exchange diagram, which eastern imperial capital served as the primary overland starting terminus under the Han and Tang dynasties?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'history-silk-road-network.svg',
      explanation:
        'Chang’an (modern Xi’an) was the eastern anchor of the overland Silk Road connecting China with Central Asia and the Mediterranean.',
      options: [
        { option_text: 'Samarkand', is_correct: false },
        { option_text: "Chang'an (Xi'an)", is_correct: true },
        { option_text: 'Alexandria', is_correct: false },
        { option_text: 'Venice', is_correct: false },
      ],
    },
    {
      question_text:
        'Why is the 1648 Peace of Westphalia considered a foundational turning point in international relations?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'history-treaties-sovereignty.svg',
      explanation:
        'Ending the Thirty Years’ War, Westphalia institutionalized the principle of territorial state sovereignty and non-interference in domestic affairs.',
      options: [
        { option_text: 'It united all European kingdoms under a single parliament', is_correct: false },
        { option_text: 'It established the principle of territorial state sovereignty', is_correct: true },
        { option_text: 'It created the Bretton Woods gold-exchange standard', is_correct: false },
        { option_text: 'It abolished maritime tariffs across the Atlantic', is_correct: false },
      ],
    },
    {
      question_text:
        'Which key mechanical improvement by James Watt transformed steam power during the First Industrial Revolution?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'history-industrial-revolutions.svg',
      explanation:
        'Watt’s separate condenser prevented repeated cooling of the main cylinder, multiplying thermal efficiency and enabling factory mechanization.',
      options: [
        { option_text: 'Adding a separate condenser to reduce heat loss', is_correct: true },
        { option_text: 'Replacing iron boilers with internal combustion spark plugs', is_correct: false },
        { option_text: 'Using alternating current generators inside mines', is_correct: false },
        { option_text: 'Substituting coal entirely with hydroelectric turbines', is_correct: false },
      ],
    },
    {
      question_text:
        'Which 1789 French revolutionary document proclaimed that citizens are born free and equal in rights and grounded sovereignty in the nation?',
      declared_difficulty: Difficulty.MEDIUM,
      explanation:
        'Adopted by France’s National Constituent Assembly in August 1789, the Declaration of the Rights of Man and of the Citizen drew heavily on Enlightenment philosophy.',
      options: [
        { option_text: 'Treaty of Tordesillas', is_correct: false },
        { option_text: 'Declaration of the Rights of Man and of the Citizen', is_correct: true },
        { option_text: 'Peace of Westphalia', is_correct: false },
        { option_text: 'Concordat of Worms', is_correct: false },
      ],
    },
    {
      question_text:
        'Which economic and monetary institutions emerged from the 1944 Bretton Woods Conference to stabilize post-WWII reconstruction and trade?',
      declared_difficulty: Difficulty.HARD,
      explanation:
        'Forty-four Allied nations established the International Monetary Fund (IMF) and the International Bank for Reconstruction and Development (World Bank).',
      options: [
        { option_text: 'League of Nations and European Coal Community', is_correct: false },
        { option_text: 'International Monetary Fund (IMF) and World Bank (IBRD)', is_correct: true },
        { option_text: 'NATO and the Warsaw Pact', is_correct: false },
        { option_text: 'OPEC and the World Trade Organization', is_correct: false },
      ],
    },
    {
      question_text:
        'What geopolitical event in 1453 severed direct European overland access to traditional Spice Route hubs and spurred Atlantic maritime exploration?',
      declared_difficulty: Difficulty.HARD,
      explanation:
        'The Ottoman conquest of Constantinople in 1453 tightened control and taxation over eastern Mediterranean trade routes, incentivizing Iberian oceanic voyages.',
      options: [
        { option_text: 'The Signing of the Treaty of Versailles', is_correct: false },
        { option_text: 'The Fall of Constantinople to the Ottoman Empire', is_correct: true },
        { option_text: 'The Partition of Bengal', is_correct: false },
        { option_text: 'The Congress of Vienna', is_correct: false },
      ],
    },
    {
      question_text:
        'How did the 1919 Treaty of Versailles contribute structurally to interwar European instability according to historians such as John Maynard Keynes?',
      declared_difficulty: Difficulty.HARD,
      explanation:
        'Keynes warned in The Economic Consequences of the Peace that punitive reparations, territorial losses, and the War Guilt Clause destabilized Weimar Germany’s economy and politics.',
      options: [
        { option_text: 'It granted Germany full colonial territories in East Asia', is_correct: false },
        { option_text: 'Punitive reparations and the War Guilt Clause strained Weimar economic and political stability', is_correct: true },
        { option_text: 'It immediately admitted the Soviet Union and Germany into NATO', is_correct: false },
        { option_text: 'It eliminated all customs borders across Central Europe', is_correct: false },
      ],
    },
  ],
  'Data Structures': [
    {
      question_text: 'In the shown Binary Search Tree, what sequence is produced by an in-order traversal?',
      declared_difficulty: Difficulty.EASY,
      image_filename: 'ds-bst-inorder.svg',
      explanation: 'In-order traversal visits Left -> Node -> Right, yielding ascending sorted keys.',
      options: [
        { option_text: '50, 30, 20, 40, 70, 60, 80', is_correct: false },
        { option_text: '20, 30, 40, 50, 60, 70, 80', is_correct: true },
        { option_text: '20, 40, 30, 60, 80, 70, 50', is_correct: false },
        { option_text: '50, 30, 70, 20, 40, 60, 80', is_correct: false },
      ],
    },
    {
      question_text: 'In the 0-indexed min-heap array diagram, what is the array index of the right child of node i?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'ds-min-heap-array.svg',
      explanation: 'For a 0-indexed binary heap, left child is 2i + 1 and right child is 2i + 2.',
      options: [
        { option_text: '2i', is_correct: false },
        { option_text: '2i + 1', is_correct: false },
        { option_text: '2i + 2', is_correct: true },
        { option_text: 'i + 2', is_correct: false },
      ],
    },
    {
      question_text: 'Referring to the weighted graph diagram, what is the shortest path distance from S to C?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'ds-dijkstra-graph.svg',
      explanation: 'Via S -> A (2) -> B (3) -> C (5), total distance is 5, shorter than direct S -> B (6) or S -> A -> C (7).',
      options: [
        { option_text: '5', is_correct: true },
        { option_text: '6', is_correct: false },
        { option_text: '7', is_correct: false },
        { option_text: '8', is_correct: false },
      ],
    },
  ],
  'Database Systems': [
    {
      question_text: 'According to the B+ Tree index diagram, why are leaf pages linked together sequentially?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'db-bplus-tree.svg',
      explanation: 'Linked leaf pages allow fast sequential scans for range predicates without re-traversing from the root.',
      options: [
        { option_text: 'To store duplicate copies of internal routing keys', is_correct: false },
        { option_text: 'To accelerate sequential range scans without revisiting upper tree levels', is_correct: true },
        { option_text: 'To replace Write-Ahead Logging during crash recovery', is_correct: false },
        { option_text: 'To prevent B+ Tree page splits on inserts', is_correct: false },
      ],
    },
    {
      question_text: 'As shown in the 3NF decomposition diagram, eliminating Student_ID -> Dept_ID -> Dept_Building removes which anomaly source?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'db-3nf-normalization.svg',
      explanation: 'Splitting into Students and Departments removes the transitive dependency of Dept_Building on Student_ID.',
      options: [
        { option_text: 'Multi-valued dependency', is_correct: false },
        { option_text: 'Transitive functional dependency', is_correct: true },
        { option_text: 'Cartesian join explosion', is_correct: false },
        { option_text: 'Phantom read anomaly', is_correct: false },
      ],
    },
  ],
  'Operating Systems': [
    {
      question_text: 'Referring to the multi-threaded process diagram, which components remain private to each individual thread?',
      declared_difficulty: Difficulty.EASY,
      image_filename: 'os-process-threads.svg',
      explanation: 'Each thread maintains its own execution stack, CPU registers, and program counter while sharing heap and code.',
      options: [
        { option_text: 'Heap memory and code segment', is_correct: false },
        { option_text: 'Private call stack, registers, and program counter', is_correct: true },
        { option_text: 'Open file descriptor table', is_correct: false },
        { option_text: 'Global static variables', is_correct: false },
      ],
    },
    {
      question_text: 'In the virtual address translation diagram, what occurs immediately after a TLB miss?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'os-tlb-paging.svg',
      explanation: 'On a TLB miss, the MMU/OS walks the page table in RAM to obtain the physical frame number and caches it in the TLB.',
      options: [
        { option_text: 'The process is terminated with SIGSEGV', is_correct: false },
        { option_text: 'A RAM page table walk resolves the frame number and updates the TLB', is_correct: true },
        { option_text: 'All physical frames are flushed to swap', is_correct: false },
        { option_text: 'Virtual addresses are converted to 16-bit offsets', is_correct: false },
      ],
    },
  ],
  'Computer Networks': [
    {
      question_text: 'In the TCP three-way handshake diagram, what acknowledgment number does the server send in step 2?',
      declared_difficulty: Difficulty.EASY,
      image_filename: 'net-tcp-handshake.svg',
      explanation: 'Upon receiving client SYN with seq = x, the server replies SYN-ACK with ack = x + 1.',
      options: [
        { option_text: 'ack = x', is_correct: false },
        { option_text: 'ack = x + 1', is_correct: true },
        { option_text: 'ack = y - 1', is_correct: false },
        { option_text: 'ack = 0', is_correct: false },
      ],
    },
    {
      question_text: 'Based on the CIDR /26 bit layout diagram, why are 2 addresses subtracted from 2^6 = 64 when counting usable hosts?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'net-cidr-subnet.svg',
      explanation: 'The all-zeros host address is reserved for the subnet network ID and the all-ones address is the broadcast address.',
      options: [
        { option_text: 'They are reserved for DNS and DHCP servers automatically', is_correct: false },
        { option_text: 'They represent the reserved network address and subnet broadcast address', is_correct: true },
        { option_text: 'IPv4 forbids even-numbered host addresses', is_correct: false },
        { option_text: 'ARP consumes 2 addresses per switch port', is_correct: false },
      ],
    },
  ],
  'Full-Stack Development': [
    {
      question_text: 'In the NestJS request pipeline diagram, which layer strips undeclared JSON fields before the controller runs?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'fs-validation-pipeline.svg',
      explanation: 'Global ValidationPipe with whitelist: true and forbidNonWhitelisted: true validates and strips unannotated fields.',
      options: [
        { option_text: 'HttpExceptionFilter', is_correct: false },
        { option_text: 'ValidationPipe', is_correct: true },
        { option_text: 'Multer DiskStorage', is_correct: false },
        { option_text: 'PostgreSQL MVCC engine', is_correct: false },
      ],
    },
    {
      question_text: 'As shown in the JWT integrity diagram, what happens when an attacker modifies the role claim in the payload?',
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: 'fs-jwt-signature.svg',
      explanation: 'Altering the payload invalidates the HMAC signature computed with JWT_SECRET, causing 401 Unauthorized.',
      options: [
        { option_text: 'The token auto-recomputes its HMAC signature in the browser', is_correct: false },
        { option_text: 'Signature verification fails and the server rejects it with 401 Unauthorized', is_correct: true },
        { option_text: 'The token converts to a session cookie', is_correct: false },
        { option_text: 'The server upgrades the user role cleanly', is_correct: false },
      ],
    },
  ],
};

function buildFallbackQuestionsForCustomCategory(
  categoryName: string,
  categoryDesc: string,
  countNeeded: number,
  svgFiles: string[],
): SeedMcq[] {
  const topic = categoryName.trim();
  const contextNote = categoryDesc?.trim() || `${topic} fundamentals and analysis`;
  const templates: SeedMcq[] = [
    {
      question_text: `Which foundational practice best strengthens conceptual mastery in ${topic}?`,
      declared_difficulty: Difficulty.EASY,
      image_filename: svgFiles[0],
      explanation: `Active problem solving grounded in ${contextNote} builds durable mastery in ${topic}.`,
      options: [
        { option_text: 'Memorizing isolated terms without context', is_correct: false },
        { option_text: 'Connecting core principles to structured practice problems', is_correct: true },
        { option_text: 'Skipping primary definitions and boundary cases', is_correct: false },
        { option_text: 'Avoiding feedback on incorrect answers', is_correct: false },
      ],
    },
    {
      question_text: `When analyzing primary evidence or models in ${topic}, what is the most reliable verification step?`,
      declared_difficulty: Difficulty.MEDIUM,
      image_filename: svgFiles[1 % svgFiles.length],
      explanation: `Cross-checking assumptions against documented evidence ensures valid conclusions in ${topic}.`,
      options: [
        { option_text: 'Cross-checking assumptions against verified evidence and constraints', is_correct: true },
        { option_text: 'Relying solely on unverified heuristics', is_correct: false },
        { option_text: 'Ignoring contradictory edge cases', is_correct: false },
        { option_text: 'Discarding historical baseline data', is_correct: false },
      ],
    },
    {
      question_text: `In advanced ${topic} evaluations, why is comparative analysis across multiple case studies valuable?`,
      declared_difficulty: Difficulty.HARD,
      image_filename: svgFiles[2 % svgFiles.length],
      explanation: `Comparing multiple cases separates generalizable laws from coincidental local factors.`,
      options: [
        { option_text: 'It eliminates the need for precise terminology', is_correct: false },
        { option_text: 'It isolates structural patterns from isolated contextual coincidences', is_correct: true },
        { option_text: 'It guarantees every system behaves identically', is_correct: false },
        { option_text: 'It removes empirical measurement requirements', is_correct: false },
      ],
    },
  ];

  const results: SeedMcq[] = [];
  let idx = 0;
  while (results.length < countNeeded) {
    const base = templates[idx % templates.length];
    const variantNum = Math.floor(idx / templates.length) + 1;
    results.push({
      ...base,
      question_text:
        variantNum === 1
          ? base.question_text
          : `${base.question_text} (Module Set ${variantNum})`,
    });
    idx += 1;
  }
  return results;
}

async function populateContent() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL is not configured in backend/.env. Please set it before running populate:content.',
    );
  }

  const uploadsDir = path.resolve(__dirname, '../../uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  // 1. Generate clean local SVG visual diagrams inside /backend/uploads
  for (const spec of SVG_SPECS) {
    const filePath = path.join(uploadsDir, spec.filename);
    fs.writeFileSync(filePath, spec.svg, 'utf8');
  }
  console.log(
    `Generated ${SVG_SPECS.length} visual SVG diagrams in ${uploadsDir}`,
  );

  // 2. Connect to PostgreSQL
  const dataSource = new DataSource(
    buildTypeOrmOptions(process.env.DATABASE_URL, process.env.DB_SSL, true),
  );
  await dataSource.initialize();
  console.log('Connected to PostgreSQL database.');

  try {
    const userRepo = dataSource.getRepository(User);
    const categoryRepo = dataSource.getRepository(Category);
    const questionRepo = dataSource.getRepository(Question);
    const optionRepo = dataSource.getRepository(QuestionOption);
    const quizRepo = dataSource.getRepository(Quiz);

    // 3. Find existing INSTRUCTOR or fallback to ADMIN
    let owner = await userRepo.findOne({
      where: { role: UserRole.INSTRUCTOR },
      order: { created_at: 'ASC' },
    });
    if (!owner) {
      owner = await userRepo.findOne({
        where: { role: UserRole.ADMIN },
        order: { created_at: 'ASC' },
      });
    }
    if (!owner) {
      throw new Error(
        'No INSTRUCTOR or ADMIN user found in database. Please seed or register an instructor/admin first.',
      );
    }
    console.log(`Content owner resolved: ${owner.full_name} (${owner.role})`);

    // 4. Add single new category: History (if not already present)
    for (const catDef of NEW_CATEGORIES) {
      const existing = await categoryRepo
        .createQueryBuilder('c')
        .where('LOWER(c.name) = LOWER(:name)', { name: catDef.name })
        .getOne();

      if (!existing) {
        const created = await categoryRepo.save(
          categoryRepo.create({
            name: catDef.name,
            description: catDef.description,
            icon: catDef.icon,
            created_by: owner.user_id,
          }),
        );
        console.log(`Category "${created.name}" created.`);
      } else {
        console.log(`Category "${existing.name}" already exists (kept).`);
      }
    }

    // 5. Fetch ALL categories and ensure >= 10 questions & >= 3-4 visual SVG questions each
    const allCategories = await categoryRepo.find({ order: { name: 'ASC' } });
    const summaryRows: Array<{
      name: string;
      before: number;
      added: number;
      after: number;
      withImages: number;
    }> = [];

    for (const category of allCategories) {
      const existingQuestions = await questionRepo.find({
        where: { category_id: category.category_id },
      });
      const existingTextSet = new Set(
        existingQuestions.map((q) => q.question_text.trim().toLowerCase()),
      );

      const categorySvgs = SVG_SPECS.filter(
        (s) => s.categoryKey.toLowerCase() === category.name.toLowerCase(),
      );
      const fallbackSvgs = SVG_SPECS.slice(0, 4).map((s) => s.filename);

      let addedCount = 0;
      const neededCount = Math.max(0, 10 - existingQuestions.length);

      const curatedPool = QUESTION_POOLS[category.name] ?? [];
      const candidateList: SeedMcq[] = [
        ...curatedPool,
        ...(neededCount > curatedPool.length
          ? buildFallbackQuestionsForCustomCategory(
              category.name,
              category.description,
              neededCount,
              categorySvgs.length > 0
                ? categorySvgs.map((s) => s.filename)
                : fallbackSvgs,
            )
          : []),
      ];

      for (const mcq of candidateList) {
        if (existingQuestions.length + addedCount >= 10) break;
        const normalized = mcq.question_text.trim().toLowerCase();
        if (existingTextSet.has(normalized)) continue;

        const savedQ = await questionRepo.save(
          questionRepo.create({
            category_id: category.category_id,
            instructor_id: owner.user_id,
            question_text: mcq.question_text.trim(),
            image_url:
              resolveQuestionImageUrl(mcq.question_text) ??
              (mcq.image_filename ? `/uploads/${mcq.image_filename}` : null),
            declared_difficulty: mcq.declared_difficulty,
            marks: 1,
            explanation: mcq.explanation.trim(),
          }),
        );

        await optionRepo.save(
          mcq.options.map((opt) =>
            optionRepo.create({
              question_id: savedQ.question_id,
              option_text: opt.option_text.trim(),
              is_correct: opt.is_correct,
            }),
          ),
        );

        existingTextSet.add(normalized);
        addedCount += 1;
      }

      // Ensure at least 4 questions in every category showcase local SVG diagrams
      const refreshedQuestions = await questionRepo.find({
        where: { category_id: category.category_id },
      });
      let withImagesCount = refreshedQuestions.filter(
        (q) => q.image_url && q.image_url.trim().length > 0,
      ).length;

      if (withImagesCount < 4) {
        const specsToAssign =
          categorySvgs.length > 0 ? categorySvgs : SVG_SPECS.slice(0, 4);
        const usedUrls = new Set(
          refreshedQuestions
            .map((q) => q.image_url)
            .filter((u): u is string => Boolean(u)),
        );

        for (const spec of specsToAssign) {
          if (withImagesCount >= 4) break;
          const targetUrl = `/uploads/${spec.filename}`;
          if (usedUrls.has(targetUrl)) continue;

          // Match question text by topic keywords first, otherwise pick next question without an image
          const withoutImage = refreshedQuestions.filter((q) => !q.image_url);
          if (withoutImage.length === 0) break;

          const matched =
            withoutImage.find((q) =>
              spec.keywordHints.some((kw) =>
                q.question_text.toLowerCase().includes(kw),
              ),
            ) ?? withoutImage[0];

          matched.image_url = targetUrl;
          await questionRepo.update(
            { question_id: matched.question_id },
            { image_url: targetUrl },
          );
          usedUrls.add(targetUrl);
          withImagesCount += 1;
        }
      }

      summaryRows.push({
        name: category.name,
        before: existingQuestions.length,
        added: addedCount,
        after: refreshedQuestions.length,
        withImages: withImagesCount,
      });
    }

    // 6. Create 1 PRACTICE and 1 PROCTORED_EXAM quiz for History if none exist
    const historyCategory = allCategories.find(
      (c) => c.name.toLowerCase() === 'history',
    );
    let historyQuizzesCreated = 0;

    if (historyCategory) {
      const existingHistoryQuizzes = await quizRepo.count({
        where: { category_id: historyCategory.category_id },
      });

      if (existingHistoryQuizzes === 0) {
        await quizRepo.save([
          quizRepo.create({
            category_id: historyCategory.category_id,
            instructor_id: owner.user_id,
            title: 'World History & Civilizations Practice',
            description:
              'Self-paced practice assessment covering river valley civilizations, the Silk Road, and major historical eras.',
            mode: QuizMode.PRACTICE,
            duration_minutes: 10,
            total_questions: 5,
            passing_score: 60,
            is_published: true,
          }),
          quizRepo.create({
            category_id: historyCategory.category_id,
            instructor_id: owner.user_id,
            title: 'Global History & Landmark Treaties Exam',
            description:
              'Timed proctored exam evaluating revolutions, sovereignty treaties, industrialization, and modern global institutions.',
            mode: QuizMode.PROCTORED_EXAM,
            duration_minutes: 15,
            total_questions: 10,
            passing_score: 70,
            is_published: true,
          }),
        ]);
        historyQuizzesCreated = 2;
      }
    }

    // 7. Print clear summary
    console.log('\n============================================================');
    console.log('        QUIZORA CONTENT POPULATION SUMMARY');
    console.log('============================================================');
    console.log(`SVG Diagrams Written: ${SVG_SPECS.length} files in /backend/uploads`);
    console.log('Category Question Counts:');
    for (const row of summaryRows) {
      console.log(
        `  - ${row.name.padEnd(24)} | Before: ${String(row.before).padStart(2)} | Added: ${String(row.added).padStart(2)} | Total: ${String(row.after).padStart(2)} | Visual Qs: ${row.withImages}`,
      );
    }
    console.log(
      `History Quizzes Created: ${historyQuizzesCreated} (1 PRACTICE [5 Qs, 10m, 60%], 1 PROCTORED_EXAM [10 Qs, 15m, 70%])`,
    );
    console.log('============================================================\n');
  } finally {
    await dataSource.destroy();
    console.log('Database connection closed cleanly.');
  }
}

populateContent().catch((err) => {
  console.error('Content population failed:', err);
  process.exit(1);
});
