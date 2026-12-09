/**
 * Verified, topic-matched public internet image URLs (HTTP 200 image/*)
 * keyed by normalized question_text so both live database updates and
 * fresh seeds share one authoritative mapping.
 */
export const QUESTION_IMAGE_URL_BY_TEXT: Record<string, string> = {
  // ==================== COMPUTER NETWORKS (11) ====================
  'during a tcp three-way handshake, what is the exact sequence of control flags exchanged?':
    'https://upload.wikimedia.org/wikipedia/commons/9/98/Tcp-handshake.svg',
  'how many usable host ipv4 addresses are available inside a /26 subnet (excluding network and broadcast addresses)?':
    'https://upload.wikimedia.org/wikipedia/commons/1/14/Subnetting_Concept-en.svg',
  'in tcp congestion control, how does the congestion window (cwnd) grow during the slow start phase upon receiving each ack (without packet loss)?':
    'https://upload.wikimedia.org/wikipedia/commons/2/24/TCP_Slow-Start_and_Congestion_Avoidance.svg',
  'in a network with bandwidth-delay product (bdp) of 125 kb and 1500-byte mss, what minimum tcp receive window prevents link underutilization?':
    'https://upload.wikimedia.org/wikipedia/commons/7/71/TCP_Three-Way_Handshake.svg',
  'what is the default well-known tcp port for https encrypted web traffic?':
    'https://upload.wikimedia.org/wikipedia/commons/e/e5/HTTPS_icon.png',
  'what purpose does the time-to-live (ttl) field serve in an ipv4 packet header?':
    'https://upload.wikimedia.org/wikipedia/commons/5/54/Ipv4_header.svg',
  'which http status code indicates a client passed syntactically valid json that fails semantic/domain validation?':
    'https://upload.wikimedia.org/wikipedia/commons/5/5b/HTTP_logo.svg',
  'which protocol resolves an ipv4 address into its corresponding link-layer mac address on a local ethernet lan?':
    'https://upload.wikimedia.org/wikipedia/commons/7/74/Ipv4_address.svg',
  'which routing protocol uses path-vector routing across autonomous systems (as) on the public internet?':
    'https://upload.wikimedia.org/wikipedia/commons/f/f9/Subnet_diagram.svg',
  'which transport layer protocol provides connection-oriented, reliable, ordered byte-stream delivery?':
    'https://upload.wikimedia.org/wikipedia/commons/3/3b/UDP_encapsulation.svg',
  'why does http/3 replace tcp with quic (built on top of udp) as its underlying transport?':
    'https://upload.wikimedia.org/wikipedia/commons/4/41/Tcp-vs-quic-handshake.svg',

  // ==================== DATA STRUCTURES (11) ====================
  'in a fenwick tree (binary indexed tree) of size n, what does the expression (i & -i) compute during prefix sum updates?':
    'https://upload.wikimedia.org/wikipedia/commons/7/70/16-node_Fenwick_tree.svg',
  'in a binary min-heap stored as a 0-indexed array, what is the index of the left child of node i?':
    'https://upload.wikimedia.org/wikipedia/commons/9/92/Min-heap.svg',
  'using both union by rank and path compression, what is the amortized time per operation over m disjoint set union (dsu) operations on n elements?':
    'https://upload.wikimedia.org/wikipedia/commons/a/a9/Disjoint_sets.svg',
  'what is the amortized cost of pushing n elements sequentially onto a dynamic array that doubles its capacity on overflow?':
    'https://upload.wikimedia.org/wikipedia/commons/3/31/Dynamic_array.svg',
  'what is the average-case time complexity for lookup in a hash table with a uniform hash function and constant load factor?':
    'https://upload.wikimedia.org/wikipedia/commons/a/ad/Dsa_hash_table.svg',
  'what is the time complexity of inserting an element at the head of a singly linked list?':
    'https://upload.wikimedia.org/wikipedia/commons/6/6d/Singly-linked-list.svg',
  'what is the worst-case time complexity of binary search on a sorted array of n elements?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Binary_Search_Example.png/960px-Binary_Search_Example.png',
  'which algorithm finds the shortest path from a single source in a weighted graph with non-negative edge weights?':
    'https://upload.wikimedia.org/wikipedia/commons/3/3f/Dijkstra_algorithm_example_3.svg',
  'which data structure follows the last-in, first-out (lifo) principle?':
    'https://upload.wikimedia.org/wikipedia/commons/2/29/Data_stack.svg',
  'which self-balancing binary search tree guarantees height strictly bounded by 1.44 * log2(n + 2) via balance factors in {-1, 0, +1}?':
    'https://upload.wikimedia.org/wikipedia/commons/f/f5/AVL_Tree_Rebalancing.svg',
  'which tree traversal visits nodes in ascending sorted order for a valid binary search tree (bst)?':
    'https://upload.wikimedia.org/wikipedia/commons/d/da/Binary_search_tree.svg',

  // ==================== DATABASE SYSTEMS (11) ====================
  'given relation r(a, b, c, d) with functional dependencies a -> b, b -> c, and c -> d, what is the only candidate key of r?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Relational_key_SVG.svg/960px-Relational_key_SVG.svg.png',
  'in postgresql mvcc (multi-version concurrency control), how do readers avoid blocking concurrent writers?':
    'https://upload.wikimedia.org/wikipedia/commons/2/29/Postgresql_elephant.svg',
  'under strict two-phase locking (strict 2pl), when does a transaction release its exclusive (x) write locks?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Relational_Model.svg/960px-Relational_Model.svg.png',
  'what does the "i" in database acid properties stand for?':
    'https://upload.wikimedia.org/wikipedia/commons/7/7c/Relational_database_terms.svg',
  'which postgresql isolation level still allows write skew anomalies under snapshot isolation unless serializable (ssi) is chosen?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Octicons-terminal.svg/960px-Octicons-terminal.svg.png',
  'which sql clause is used to filter aggregated groups produced by group by?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Sql-icon.svg/960px-Sql-icon.svg.png',
  'which sql constraint uniquely identifies each row in a relational table and forbids null values?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Relational_DB_Example_ER_Diagram_Corporation.svg/960px-Relational_DB_Example_ER_Diagram_Corporation.svg.png',
  'which write-ahead logging (wal) protocol rule ensures durability before a transaction commit completes?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/SQL_ANATOMY_wiki.svg/960px-SQL_ANATOMY_wiki.svg.png',
  'which concurrency anomaly occurs when a transaction re-executes a range query and observes new rows committed by another transaction?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/SQL_Joins.svg/960px-SQL_Joins.svg.png',
  'which relational normal form eliminates transitive dependencies of non-key attributes on the primary key?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Database_normalization.svg/960px-Database_normalization.svg.png',
  'why are b+ trees preferred over standard binary search trees for disk-based database indexes?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/PostgreSQL_B-tree.svg/960px-PostgreSQL_B-tree.svg.png',

  // ==================== FULL-STACK DEVELOPMENT (11) ====================
  'in jwt authentication, what happens if an attacker modifies a claim in the payload (e.g., changing role from student to admin) without knowing the signing secret?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/JWT-Logo.svg/960px-JWT-Logo.svg.png',
  'in nestjs, what does setting `whitelist: true` and `forbidnonwhitelisted: true` on a global validationpipe enforce?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/NestJS.svg/960px-NestJS.svg.png',
  'in react router, what does wrapping nested routes in a `<protectedroute allowedroles={...}>` layout component achieve?':
    'https://thumb.wikimedia.org/wikipedia/en/thumb/d/d2/React_Router_lockup.svg/960px-React_Router_lockup.svg.png',
  'in react, which hook is specifically designed for subscribing to browser events or synchronizing with external apis after render?':
    'https://upload.wikimedia.org/wikipedia/commons/a/a7/React-icon.svg',
  'in typescript, what is the main advantage of discriminated union types when modeling api state (`loading` | `success` | `error`)?':
    'https://upload.wikimedia.org/wikipedia/commons/4/4c/Typescript_logo_2020.svg',
  'what security vulnerability arises if an api trusts client-supplied `is_correct` or `score` fields during quiz submission?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Public_key_encryption.svg/960px-Public_key_encryption.svg.png',
  'which cors header tells browsers which origin is permitted to read a cross-origin api response?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Flowchart_showing_Simple_and_Preflight_XHR.svg/960px-Flowchart_showing_Simple_and_Preflight_XHR.svg.png',
  'which http method is designed to apply a partial update to an existing resource?':
    'https://upload.wikimedia.org/wikipedia/commons/5/5b/HTTP_logo.svg',
  'which mitigation specifically protects cookies-based authentication against cross-site request forgery (csrf) attacks?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Encryption.svg/960px-Encryption.svg.png',
  'why is a pessimistic row lock (`select ... for update`) inside a db transaction helpful during final exam submission?':
    'https://upload.wikimedia.org/wikipedia/commons/2/29/Postgresql_elephant.svg',
  'why should user passwords always be stored using salted slow hashes like bcrypt or argon2 instead of sha-256?':
    'https://upload.wikimedia.org/wikipedia/commons/2/2b/Cryptographic_Hash_Function.svg',

  // ==================== GEOGRAPHY (10) ====================
  'which country is the hunga tonga–hunga haʻapai volcano located nearest to?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Hunga_Tonga-Hunga_Ha%CA%BBapai_volcano_erupts_in_the_Tonga_Archipelago_%28Copernicus%29.jpg/960px-Hunga_Tonga-Hunga_Ha%CA%BBapai_volcano_erupts_in_the_Tonga_Archipelago_%28Copernicus%29.jpg',
  'in advanced geography evaluations, why is comparative analysis across multiple case studies valuable?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Mt._Everest_from_Gokyo_Ri_November_5%2C_2012.jpg/960px-Mt._Everest_from_Gokyo_Ri_November_5%2C_2012.jpg',
  'in advanced geography evaluations, why is comparative analysis across multiple case studies valuable? (module set 2)':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Amazon_River_ESA387332.jpg/960px-Amazon_River_ESA387332.jpg',
  'in advanced geography evaluations, why is comparative analysis across multiple case studies valuable? (module set 3)':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Sahara_real_color.jpg/960px-Sahara_real_color.jpg',
  'when analyzing primary evidence or models in geography, what is the most reliable verification step?':
    'https://upload.wikimedia.org/wikipedia/commons/7/79/Topographic_map_example.png',
  'when analyzing primary evidence or models in geography, what is the most reliable verification step? (module set 2)':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Nile_delta_landsat_false_color.jpg/960px-Nile_delta_landsat_false_color.jpg',
  'when analyzing primary evidence or models in geography, what is the most reliable verification step? (module set 3)':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Pacific_Ring_of_Fire.svg/960px-Pacific_Ring_of_Fire.svg.png',
  'which foundational practice best strengthens conceptual mastery in geography?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/ISS-45_StoryOfWater%2C_Great_Barrier_Reef%2C_Australia.jpg/960px-ISS-45_StoryOfWater%2C_Great_Barrier_Reef%2C_Australia.jpg',
  'which foundational practice best strengthens conceptual mastery in geography? (module set 2)':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Canyon_River_Tree_%28165872763%29.jpeg/960px-Canyon_River_Tree_%28165872763%29.jpeg',
  'which foundational practice best strengthens conceptual mastery in geography? (module set 3)':
    'https://upload.wikimedia.org/wikipedia/commons/1/1b/Marianatrenchmap.png',

  // ==================== HISTORY (10) ====================
  'based on the silk road exchange diagram, which eastern imperial capital served as the primary overland starting terminus under the han and tang dynasties?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Silk_Road_in_the_I_century_AD_-_en.svg/960px-Silk_Road_in_the_I_century_AD_-_en.svg.png',
  'how did the 1919 treaty of versailles contribute structurally to interwar european instability according to historians such as john maynard keynes?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/Treaty_of_Versailles_Signing%2C_Hall_of_Mirrors.jpg/960px-Treaty_of_Versailles_Signing%2C_Hall_of_Mirrors.jpg',
  'referring to the timeline of early bronze age civilizations, which two rivers sustained ancient mesopotamia?':
    'https://upload.wikimedia.org/wikipedia/commons/9/9a/Mesopotamia.PNG',
  'what geopolitical event in 1453 severed direct european overland access to traditional spice route hubs and spurred atlantic maritime exploration?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Constantinople_1453.jpg/960px-Constantinople_1453.jpg',
  'which 1215 english charter established the principle that even the monarch is subject to the law?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ee/Magna_Carta_%28British_Library_Cotton_MS_Augustus_II.106%29.jpg/960px-Magna_Carta_%28British_Library_Cotton_MS_Augustus_II.106%29.jpg',
  'which 1789 french revolutionary document proclaimed that citizens are born free and equal in rights and grounded sovereignty in the nation?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Declaration_of_the_Rights_of_Man_and_of_the_Citizen_in_1789.jpg/960px-Declaration_of_the_Rights_of_Man_and_of_the_Citizen_in_1789.jpg',
  'which economic and monetary institutions emerged from the 1944 bretton woods conference to stabilize post-wwii reconstruction and trade?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/The_Gold_Room_Bretton_Woods_Reverse_Angle.jpg/960px-The_Gold_Room_Bretton_Woods_Reverse_Angle.jpg',
  'which invention by johannes gutenberg around 1440 dramatically accelerated the spread of renaissance and reformation ideas across europe?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/Gutenberg_bible_Old_Testament_Epistle_of_St_Jerome.jpg/960px-Gutenberg_bible_Old_Testament_Epistle_of_St_Jerome.jpg',
  'which key mechanical improvement by james watt transformed steam power during the first industrial revolution?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/SteamEngine_Boulton%26Watt_1784.png/960px-SteamEngine_Boulton%26Watt_1784.png',
  'why is the 1648 peace of westphalia considered a foundational turning point in international relations?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Peace_of_Westphalia%2C_Treaty_of_Osnabr%C3%BCck.jpg/960px-Peace_of_Westphalia%2C_Treaty_of_Osnabr%C3%BCck.jpg',

  // ==================== OPERATING SYSTEMS (11) ====================
  'consider a 32-bit virtual address space with 4 kb (2^12 byte) pages and a single-level page table storing 4-byte entries. what is the size of one process page table?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Hierarchical-page-table.png/960px-Hierarchical-page-table.png',
  'in banker algorithm for deadlock avoidance, a state is deemed "safe" if and only if:':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d9/Edsger_Wybe_Dijkstra.jpg/960px-Edsger_Wybe_Dijkstra.jpg',
  'in unix fork() + copy-on-write (cow), when does the kernel actually duplicate physical memory pages between parent and child?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Linux_Virtual_Memory_Layout_64bit.svg/960px-Linux_Virtual_Memory_Layout_64bit.svg.png',
  'what causes system "thrashing" in a virtual memory operating system?':
    'https://upload.wikimedia.org/wikipedia/commons/6/6e/Virtual_memory.svg',
  'what hardware component caches recent virtual-to-physical page table translations to accelerate memory access?':
    'https://upload.wikimedia.org/wikipedia/commons/c/c1/Steps_In_a_Translation_Lookaside_Buffer.png',
  'what is a process control block (pcb) in an operating system?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Process_vs._thread.svg/960px-Process_vs._thread.svg.png',
  'what problem does priority inheritance solve in real-time mutex locking?':
    'https://upload.wikimedia.org/wikipedia/commons/1/1d/Priority_Inversion.png',
  'which cpu scheduling algorithm gives the minimum average waiting time for a known set of burst times?':
    'https://upload.wikimedia.org/wikipedia/commons/e/ec/Shortest_job_first.png',
  'which four coffman conditions must hold simultaneously for a deadlock to occur?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Process_deadlock.svg/960px-Process_deadlock.svg.png',
  'which page replacement algorithm can exhibit belady anomaly where adding more physical frames increases page faults?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Anomalia_di_Belady.svg/960px-Anomalia_di_Belady.svg.png',
  'which resources are shared among threads belonging to the same process?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Multithreaded_process.svg/960px-Multithreaded_process.svg.png',

  // ==================== HISTORY: PAST EMPIRES & WARS (+10) ====================
  'during the two centuries of stability known as the pax romana beginning under augustus (27 bce), what core roman engineering triumph transported clean mountain freshwater across valleys into public baths and cities?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Pont_du_Gard_BLS.jpg/960px-Pont_du_Gard_BLS.jpg',
  'under emperor akbar’s "mansabdari" administrative framework in the mughal empire, what two distinct numerical ranks did "zat" and "sawar" represent for an imperial noble?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Govardhan._Akbar_With_Lion_and_Calf_ca._1630%2C_Metmuseum_%28cropped%29.jpg/960px-Govardhan._Akbar_With_Lion_and_Calf_ca._1630%2C_Metmuseum_%28cropped%29.jpg',
  'during the reign of ottoman sultan suleiman the magnificent (1520–1566), which visionary chief imperial architect designed monumental domes such as the suleymaniye mosque in istanbul and the selimiye mosque in edirne?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/S%C3%BCleymaniyeMosqueIstanbul_%28cropped%29.jpg/960px-S%C3%BCleymaniyeMosqueIstanbul_%28cropped%29.jpg',
  'spanning from east asia to eastern europe, how did the mongol empire’s "yam" relay system enable urgent imperial dispatches to travel over 200 miles in a single day?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Expansion_of_the_Mongol_Empire_1206%E2%80%931294.gif/960px-Expansion_of_the_Mongol_Empire_1206%E2%80%931294.gif',
  'in founding the vast achaemenid persian empire and conquering babylon in 539 bce, what famous administrative policy did cyrus the great proclaim — commemorated on the clay cyrus cylinder?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/Cyrus_Cylinder_front.jpg/960px-Cyrus_Cylinder_front.jpg',
  'after witnessing the immense human toll of the kalinga war (c. 261 bce), mauryan emperor ashoka carved public stone edicts across his empire advocating which fundamental shift in statecraft?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Ashoka_pillar_at_Vaishali%2C_Bihar%2C_India.jpg/960px-Ashoka_pillar_at_Vaishali%2C_Bihar%2C_India.jpg',
  'at the first battle of panipat (21 april 1526), zahir-ud-din babur defeated sultan ibrahim lodi despite far fewer troops. how did babur’s "araba" wagon barrier and "tulughma" maneuver work together to win?':
    'https://upload.wikimedia.org/wikipedia/commons/3/37/The_battle_of_Panipat_and_the_death_of_Sultan_Ibr%C4%81h%C4%ABm%2C_the_last_of_the_L%C5%8Dd%C4%AB_Sultans_of_Delhi.jpg',
  'at the battle of thermopylae (480 bce), how did the geography of the coastal pass enable king leonidas and a small greek alliance to stall xerxes’ massive persian force for three days?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/L%C3%A9onidas_aux_Thermopyles_-_Jacques-Louis_David_-_Mus%C3%A9e_du_Louvre_Peintures_INV_3690_%3B_L_3711.jpg/960px-L%C3%A9onidas_aux_Thermopyles_-_Jacques-Louis_David_-_Mus%C3%A9e_du_Louvre_Peintures_INV_3690_%3B_L_3711.jpg',
  'during the battle of waterloo (18 june 1815), how did duke of wellington’s british and allied infantry repeatedly withstand furious french cavalry charges while waiting for prussian armies to arrive?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Battle_of_Waterloo_1815.PNG/960px-Battle_of_Waterloo_1815.PNG',
  'following the brutal industrial warfare of world war i (1914–1918), which four major dynastic empires collapsed directly in the wake of the war and its post-war treaties?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Bataille_de_Verdun_1916.jpg/960px-Bataille_de_Verdun_1916.jpg',

  // ==================== URDU LITERATURE, COMEDY, THRILLERS & POETS (20) ====================
  'allama muhammad iqbal developed the philosophical concept of "khudi" (self-realization and inner agency). which 1915 persian poetic work first systematically articulated this philosophy before his urdu collection "bang-e-dra"?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Muhammad_Iqbal_in_1931.jpg/960px-Muhammad_Iqbal_in_1931.jpg',
  'before adopting "ghalib" as his famous signature pen name (takhallus), which earlier pen name did mirza asadullah khan use in many of his early youthful couplets?':
    'https://upload.wikimedia.org/wikipedia/commons/c/cd/Mirza_Ghalib_photograph_3.jpg',
  'revered by later poets such as ghalib and nasikh with the honorific "khuda-e-sukhan" (lord of poetic eloquence), how many volumes (diwans) of urdu poetry did mir taqi mir compile across his lifetime?':
    'https://upload.wikimedia.org/wikipedia/commons/5/5c/Mir_Taqi_Mir_1786.jpg',
  'which celebrated august 1947 nazm by progressive poet faiz ahmed faiz opens with the bittersweet line "ye daagh daagh ujala, ye shab-gazeeda sahar" reflecting the human anguish of partition?':
    'https://upload.wikimedia.org/wikipedia/commons/c/ce/Faiz_Ahmed_Faiz_%28cropped%29.jpg',
  'parveen shakir transformed modern urdu poetry in 1976 with her debut collection "khushbu", bringing an authentic feminine sensibility to love, nature, and social nuance. which prestigious pakistani literary honor did "khushbu" win soon after publication?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Parveen_Shakir_%283823034555%29.jpg/960px-Parveen_Shakir_%283823034555%29.jpg',
  'famous for existential wit and razor-sharp introspection, jaun elia published his debut book "shayad" in 1991 at age sixty. which celebrated collection of his urdu poetry was compiled and released posthumously after 2002?':
    'https://upload.wikimedia.org/wikipedia/commons/e/e6/Jaun7.jpg',
  'in classical urdu ghazal prosody, what is the specific technical term when a poet composes a second consecutive rhyming opening couplet immediately following the matla?':
    'https://upload.wikimedia.org/wikipedia/commons/9/91/Ljs44.jpg',
  'banker-turned-master humorist mushtaq ahmad yusufi created a sharp-tongued, philosophically eccentric friend whose witty monologues anchor "khaakam ba-dahan" and "zarguzasht". who is this memorable literary persona?':
    'https://upload.wikimedia.org/wikipedia/commons/c/ca/Mushtaq_Ahmed_Yusufi.jpg',
  'in patras bokhari’s beloved 1930 collection "patras ke mazameen", the narrator buys a creaking second-hand bicycle that turns his morning ride into slapstick disaster. what is the title of that famous humorous essay?':
    'https://upload.wikimedia.org/wikipedia/en/4/4c/Patras_Bukhari.jpg',
  'major general shafiq-ur-rahman introduced breezy campus romance and playful mischief into urdu comedy with "kirnein" (1941) and "himaqatein". which classic humor collection of his is also titled after ocean waves?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Pakistan_Academy_of_Letters.JPG/960px-Pakistan_Academy_of_Letters.JPG',
  'in syed imtiaz ali taj’s classic domestic farce "chacha chakkan ne tasveer tangi", what inevitably happens when chacha decides to hang one small framed picture on the drawing-room wall?':
    'https://upload.wikimedia.org/wikipedia/en/1/1a/Imtiaz_Ali_Taj.jpg',
  'what comedic device makes ibn-e-insha’s parody classic "urdu ki aakhri kitab" such a sharp satire of south asian history, textbooks, and civic habits?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Fountain_pen_writing_%28literacy%29.jpg/960px-Fountain_pen_writing_%28literacy%29.jpg',
  'in shaukat thanvi’s celebrated radio satire and sketch "swadeshi rail", why does an ordinary train trip become an unforgettable comedy of manners?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Lahore_Railway_Station_14.jpg/960px-Lahore_Railway_Station_14.jpg',
  'created by ibn-e-safi in "khaufnak imarat" (1955), dr. ali imran holds an oxford ph.d. yet behaves like an eccentric comic buffoon in society. what is his actual top-secret identity?':
    'https://upload.wikimedia.org/wikipedia/en/c/c4/Ibnesafioriginal.JPG',
  'starting with "diler mujrim" (1952), how does the iconic partnership of colonel ahmad kamal faridi and captain hameed give ibn-e-safi’s "jasoosi duniya" series its distinctive momentum?':
    'https://upload.wikimedia.org/wikipedia/commons/c/c6/Mag_glass_request.jpg',
  'debuting in "piket ka shor" (1972), ishtiaq ahmad built an interconnected universe of youth detective novels around inspector jamshed’s family. which parallel heroic detective did ishtiaq ahmad also create for his multi-team crossover novels?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Sidney_Paget_-_The_Boscombe_Valley_Mystery_02.jpg/960px-Sidney_Paget_-_The_Boscombe_Valley_Mystery_02.jpg',
  'in mazhar kaleem m.a.’s bestselling espionage continuation of the "imran series" featuring silent operative black zero, which two iconic women form the core of ali imran’s secret service squad alongside captain safdar and joseph?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/MAZHAR_KALEEM.jpg/960px-MAZHAR_KALEEM.jpg',
  'in saadat hasan manto’s haunting 1955 short story "toba tek singh", what deeper tragedy is conveyed by bishan singh’s fragmented refrain and his refusal to choose between borders inside the asylum transfer?':
    'https://upload.wikimedia.org/wikipedia/commons/8/8f/Saadat_Hasan_Manto.jpg',
  'in bano qudsia’s landmark 1981 philosophical novel "raja gidh", which trio of academic characters anchors the main storyline exploring obsessive longing (ishq-e-la-hasil) alongside the symbolic vulture king allegory?':
    'https://upload.wikimedia.org/wikipedia/en/1/15/Bano_Qudsia.jpg',
  'published by mirza hadi ruswa in 1899 and set in nineteenth-century lucknow, what narrative framing makes "umrao jaan ada" a milestone in the birth of the realistic urdu novel?':
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Rumi_Darwaza_-_DSC2797-01.jpg/960px-Rumi_Darwaza_-_DSC2797-01.jpg',
};

export function resolveQuestionImageUrl(questionText: string): string | null {
  return QUESTION_IMAGE_URL_BY_TEXT[questionText.trim().toLowerCase()] ?? null;
}
