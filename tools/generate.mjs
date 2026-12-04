// tools/generate.mjs — CODE TOWER climb generator (build time only).
// NOT shipped in game/. Node standard library only.
//
// What it does:
//   1. Reads game/src/words.js as text, pools every quoted word from all
//      three arrays, and regroups by exact length (4, 5, 6). A word that
//      landed in the wrong array still lands in its own length's graph.
//   2. Builds a wildcard-pattern neighbour index ("c*ld" -> cold, cord,
//      card ...) and BFSes from each candidate target, stamping the
//      shortest distance (par) on every reachable word.
//   3. For (start, target) pairs at par 4-6 it walks the BFS tree depth
//      first, following only edges that step one closer to the target, and
//      keeps a pair when SOME shortest path's changed-letter sequence —
//      the letter introduced at each rung, in climb order — spells a real
//      dictionary word of length par. That word is the climb's secret
//      CODE. Prefix pruning (the letters so far must start some code
//      word) keeps the search fast.
//   4. Ranks candidates (common code word first, then common start and
//      target, then a spread of pars) and greedily picks distinct code
//      words: 16 four-letter, 16 five-letter, 11 six-letter climbs.
//   5. Re-verifies every shipped climb from scratch (BFS par recomputed,
//      every rung one letter apart, changed letters spell the code) and
//      writes game/src/towers.js.
//
// Usage: node tools/generate.mjs   (run from the repository root)
// Exit code 1 when fewer than 30 climbs verify — the build does not ship.
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WORDS_PATH = join(ROOT, "game", "src", "words.js");
const OUT_PATH = join(ROOT, "game", "src", "towers.js");

const WANT = { 4: 16, 5: 16, 6: 11 };
const MIN_TOTAL = 30;
const MAX_CANDIDATES_PER_LEN = 400;
const MAX_DFS_NODES_PER_PAIR = 1200;
const TIME_BUDGET_MS = 150_000;

// Very common words, used only to rank climbs: a climb whose code, start
// and target are all everyday words reads better than one built from
// rare words. Every word here is also in the dictionary.
const COMMON = {
  4: new Set(
    "with that have this from they been were said each will would there what about into than them then some time very when come here just like long make many over such take well word play game gold star fire wind cold warm hard easy free good best last next only also back ball band bank bare barn base bath bear beat bell bend bird bite blow blue boat body boil bold bolt bomb bond bone book boom boot bore born boss both bowl buck bull bump burn bush busy cake call calm came camp cape card care cart case cash cast cats cave cell cent chap chat chef chin chip chop city clan clap claw clay clip club clue coal coat code coil coin cold colt comb come cone cook cool coop cope copy cord core cork corn cost cove crab crew crib crop crow cube cuff cult curb cure curl cute dare dark dart dash data date dawn days daze dead deaf deal dean dear debt deck deed deep deer deli demo dent deny desk dial dice died diet digs dime dine ding dips dire dirt dish disk dive dock does dogs doll dome done doom door dope dose dots dove down doze drag draw drew drip drop drum duck duct dude duel dues duet duke dull dumb dump dune dunk dupe dusk dust duty earn ears ease east easy eats echo edge edit eggs else emit ends envy epic eras ever evil exam exit eyed eyes face fact fade fail fair fake fall fame fang fans fare farm fast fate fats fear feed feel fees feet fell felt fend fern fest feud fibs figs file fill film find fine fins fish fist fits five flag flap flat flaw flea fled flee flew flex flip flow foam foes fogs foil fold folk fond font food fool foot ford fore fork form fort foul four fowl free fret frog from fuel full fume fund funk furs fury fuse fuss fuzz gain gait gala gale gall gals game gang gaps garb gasp gaze gear gems gene gent gets gift gigs gill gilt gins girl gist give glad glee glen glue glut gnat gnaw goad goal goat gods goes gold golf gone gong good goof goon gore gown grab gram gran gray grew grey grid grim grin grip grit grog grow grub gulp gums guns guru gush gust guts guys hack hail hair half hall halt hand hang hard harm harp hash hate hats haul have hawk haze head heal heap hear heat heed heel held hell helm help herb herd here hero hers hide high hike hill hint hire hiss hits hive hold hole holy home hone honk hood hoof hook hoop hops horn hose host hour howl huge hull hums hung hunt hurl hurt hush huts hymn hype icon idea idle idol inch into ions iris iron isle itch item jack jade jail jams jars jaws jazz jeep jeer jerk jest jets jigs jilt jinx jobs jock join joke jolt joys jugs jump junk jury just keen keep kegs kept keys kick kids kill kiln kind king kink kiss kite kits knee knew knit knob knot know labs lace lack lacy lade lads lady lags laid lain lair lake lamb lame lamp land lane laps lard lark lash lass last late lath laud lava lawn laws lays laze lazy lead leaf leak lean leap leek leer left legs lend lens lent less lest lets liar lice lick lids lies lieu life lift like lilt lily limb lime limp line link lint lion lips lira lisp list lite live load loaf loan lock logs loin lone long look loom loon loop loot lord lore lose loss lost lots loud love lows luck lugs lull lump lung lure lurk lush lust lute luxe mace made mage maid mail maim main make male mall malt mama mane many maps mare mark mars mart mash mask mass mast mate math mats maul maws maze mead meal mean meat meek meet meld melt memo mend menu meow mere mesa mesh mess meta mica mids mild mile milk mill mime mind mine mint mire miss mist mite mitt moan moat mock mode mods mold mole molt monk mono mood moon moor moot mope mops more morn moss most moth move much muck muff mugs mule mull mums murk muse mush musk must mute mutt nags name nape naps navy nays near neat neck need nerd nest nets news next nibs nice nick nigh nine nips nits nobs nods node none nook noon nope norm nose nosh nosy note noun nows nude null numb nuns nuts oaks oars oats obey odds odes ogre oils oily okra once ones only onto onyx oops ooze opal open opts oral orbs ores orgy ouch ours oust outs oval oven over owed owes owls owns oxen pace pack pact pads page paid pail pain pair pale pall palm pals pane pang pans pant papa pare park part pass past pate path pats pays peak pear peas peat peck peek peel peep peer pegs pelt pens pent perk perm pest pets pick pies pigs pile pill pine ping pink pins pint pipe piss pita pits pity plan play plea plod plot plow ploy plug plum plus pock pods poem poet poke poky pole poll polo pond pong pool poor pops pore pork port pose posh post pots pout pram pray prep prey prim prod prom prop puff pull pulp pump puns punt puny pups pure purr push puss putt puts quit quiz race rack rage raid rail rain rake rams rang rank rant rape rapt rare rash rasp rats rave raze read real reap rear redo reed reef reel refs rein rely rend rent reps rest ribs rice rich ride rift rigs rim ring riot ripe rise risk rite road roam roar robe rock rode rods role roll roof room root rope rose rosy rota rots rout rove rows rude rugs ruin rule rump rung runs runt rush rust ruth sack safe saga sage said sail sake sale salt same sand sane sang sank sash sass save says scan scar seal seam sear seas seat sect seed seek seem seen seep seer sees self sell semi send sent sept sere serf sets sewn shed ship shoe shop shot show shun shut sick side sigh sign silk sill silt sing sink sins sire sits size skew skid skin skip slab slam slap sled slid slim slip slit slog slop slot slow slug slum slur smug snob snow snub snug soak soap soar sock soda sofa soft soil sold sole solo some song sons soon soot sore sort soul soup sour span spat spin spit spur spot stab stag star stay stem step stir stop stub stud such suck sued sues suit sulk sung sunk suns sure surf swab swam swan swap sway swim tack tact tail take tale talk tall tame tang tank tape taps tare tarp tart task taut teak teal team tear tech teem teen tell temp tend tent term tern test text than that thaw thee them then thin thud thus tick tide tidy tied tier ties till tilt time tine ting tint tiny tips tire toad toes toil told toll tomb tome tone tons tool toot tops tore torn toss tour tout town toys trap tray tree trek trim trio trip trot true tube tuck tuft tuna tune turf turn twig twin type tyre ugly undo undue unit upon urge used user uses vain vale vamp vane vans vary vase vast veal veer veil vein vent verb very vest veto vial vibe vice view vine visa vise void volt vote wage wail wait wake walk wall wand want ward ware warm warn warp wart wary wash wasp wave weak wear webs weed week weep weld well went were west what whim whip wide wife wild will wind wine wing wink wins wipe wire wise wish wisp with woke wolf wood wool word wore work worm worn wrap wren wrote yard yarn yawn year yell zero zest zinc zone zoom".split(" "),
  ),
  5: new Set(
    "about above abuse actor acute adapt admit adopt adult after again agent agree ahead alarm album alert alike alive allow alone along aloud alpha altar alter amber amend among amount amuse angel anger angle angry animal ankle annoy annual answer apart apple apply arena argue arise armor around arose arrive arrow aside askew asleep asset atlas attach attack audio audit author autumn avenue avoid awake award aware awful badge baker ball ballet banana band bank bare bark barn barrel base basic basket bass bath battle beach beak beam bean bear beard beast beat beauty beef beer beet before began begin begun being bell below belt bench bend berry beside best better beyond bird birth bite bitter black blade blame blank blast blaze bleed blend bless blind block blood bloom blow blue bluff board boat body boil bold bolt bomb bond bone bonus book boom boost boot border bore born borrow boss both bother bottle bottom bought bounce bound bowl brain branch brave bread break breeze brick bride bridge brief bright bring broad broke bronze brook broom brother brown brush bubble bucket budget build bulb bulk bull bump bunch burden burn burst bury bush busy butter button buyer cabin cable cage cake call calm camera camp cancel cancer candle candy canvas capable capital captain carbon card care career cargo carpet carry cart case cash cast castle catch cause ceiling cell center century chain chair chance change chaos chapter charge charm chart chase cheap check cheek cheese chef chest chicken chief child chip choice choose chop church circle citizen city civil claim class claw clay clean clear clerk clever click client cliff climb clock close cloth cloud club clue coach coal coast coat code coffee coin cold collar college colony color column comb combat come comfort comic command comment common company compare compete complete complex compose computer concept concern concert conclude conduct confirm conflict connect consider consist constant contact contain content contest context control cook cool copper copy cord core corn corner correct cost cotton couch could count country county couple courage course court cousin cover crack craft crash crazy cream create credit creek crew crime crisis critic crop cross crowd crown crucial crude cruel crush culture cure curious current curtain curve custom cycle daily damage dance danger dark data date daughter dawn deal dear death debate debt decade decide declare decline deep deer defeat defend define degree delay deliver demand deny depend deposit depth deputy derive describe desert design desire desk despite detail detect develop device devil diagram dialogue diamond diary diet differ dinner direct dirty discover discuss disease dish disk dismiss display distance distant distinct district divide divine doctor dollar domain door double doubt dove down dozen draft drag drain drama draw dream dress drift drill drink drive driver drop drum duck dull dump during dust duty eager eagle early earn earth ease easily east easy echo economy edge edit editor effect effort eight either elbow elder elect elegant element elite else embark embrace emerge emotion employ empty enable enemy energy engage engine english enjoy enough enter entire entry equal error escape essay estate estimate ethics even evening event every evidence evil exact exam examine example exceed except exchange excite excuse exercise exhibit exist exit expand expect expense expert explain explode explore export expose express extend extra face fact factor fade fail fair faith fall false fame family famous fancy farm fashion fast fate father fault favor fear feast feature feed feel fellow female fence fiction field fierce fifteen fifth fifty fight figure file fill film final finance find fine finger finish fire firm first fish fitness flag flame flash flat flavor flee fleet flesh flight float flood floor flour flow flower fluid focus fold folk follow food fool foot force forest forget fork form formal format former forth fortune forward found frame france free freedom freeze french frequent fresh friend frog front frost fruit fuel full function fund funny future gain galaxy gallery game garden gate gather gave gear gender gene general genius genre gentle genuine gesture ghost giant gift girl give given glad glance glass global glory glove glow goal gold golden golf good govern grab grace grade grain grand grant grape graph grasp grass grateful grave gray great green greet grey grid grief grin grind grip grocery ground group grow growth guard guess guest guide guilt guitar habit hair half hall hand handle hang happen happy hard harm hate have hawk head heal health healthy hear heart heat heaven heavy height hello help hence hero hidden hide high hill hint hire history hobby hold hole holiday hollow holy home honest honey honor hope horizon horn horror horse hospital host hotel hour house however huge human humor hundred hunt hurry hurt husband ice icon idea ideal identify idle ignore image imagine impact imply import impose improve inch include income indeed index indicate indoor industry infant infect inform initial injury inner input insect inside insight insist inspire install instance instead instrument insult insurance intend intense interest internal into introduce invent invest invite involve iron island issue item itself jacket jail january japan jazz jeans jewel join joint joke journal journey joy judge juice july jump june junior jury just justice justify keen keep kick kill kind king kingdom kiss kitchen knee knife knock know knowledge label labor lack ladder lady lake lamp land landscape lane language large largely laser last late later laugh launch law lawn lawyer layer lazy lead leader leaf league lean learn leather leave lecture left legal legend lemon lend length lens less lesson letter level library license life lift light like likely limb limit line link lion liquid list listen literature little live load loan local locate lock logic lonely long look loose lord lose loss loud love loyal luck lucky luggage lunch lung machine magazine magic mail main maintain major make male mall manage manner many march margin mark market marry mask mass master match mate material matter maybe mayor meal mean measure meat media medical medium meet member memory mental mention menu mere merely mess message metal meter method middle might mild mile milk mill mind mine minister minor minute mirror miss mission mistake mix mode model modern modest modify moment money monitor month mood moon moral morning most mostly mother motion motor mount mountain mouse mouth move movie much multiple murder muscle museum music must mutual myself mystery nail name narrow nation native natural nature near nearly neat necessary neck need needle negative neighbor neither nerve nest network neutral never news next nice night nine noble nobody noise none noon normal north nose note nothing notice notion novel now nuclear number nurse object observe obtain obvious occasion occur ocean offer office officer official often oil once one only onto open operate opinion oppose option orange order ordinary organ organic origin other otherwise ought outcome outer output outside oven over overall owe own owner pace pack package page pain paint pair palace pale panel panic paper parent park part participate particular partner party pass passage passenger passion past path patience patient pattern pause pay peace peak peanut pencil people pepper perfect perform perhaps period permanent permit person personal perspective phase phone photo phrase physical piano pick picture piece pilot pink pioneer pipe pitch pity place plain plan plane planet plant plastic plate platform play player pleasant please pleasure plenty plot plug plunge plus pocket poem poet poetry point poison police policy political politics pollution pool poor popular population port pose position positive possess possible post potato potential pound pour powder power practical practice praise pray precise predict prefer prepare present president press pressure pretty prevent previous price pride priest primary prime prince print prior prison private prize probably problem procedure proceed process produce product profession profit program progress project promise promote prompt proof proper property proposal propose protect proud prove provide public publish pull pulse pump punch punish purchase pure purpose pursue push quality quarter queen question quick quiet quite quote race radio rail rain raise range rank rapid rare rate rather reach react read ready real reality realize really reason receive recent recognize recommend record recover reduce refer reflect reform refuse regard region register regular reject relate relation relative relax release relevant relief religion rely remain remark remember remind remote remove rent repair repeat replace reply report represent request require rescue research resist resolve resource respect respond response responsible rest restaurant result retain retire return reveal revenue review reward rice rich ride right ring rise risk river road rock role roll romantic roof room root rope rough round route royal rude rule rural rush safe sail salad salary sale salt same sample sand satellite satisfy sauce save scale scan scare scene schedule scheme school science scientific scientist scope score scrap scream screen script search season seat second secret section secure seed seek seem select self sell send sense sensitive sentence separate sequence series serious serve service session settle seven several severe shade shadow shake shall shame shape share sharp sheep sheet shelf shell shelter shift shine ship shirt shock shoe shoot shop shore short shot should shoulder shout show shower shut sick side sigh sight sign signal silent silk silly silver similar simple since sing single sink sister site situation size skill skin sleep slice slide slight slip slow small smart smell smile smoke smooth snake snap snow soap soccer social society sock soft soil solar soldier solid solution solve some somebody someone something sometimes son song soon sorry sort soul sound soup source south space spare speak special specific speech speed spell spend sphere spill spin spirit spite split spoke sponsor spoon sport spray spread spring square squeeze stable staff stage stain stair stand standard star stare start state statement station stay steady steak steal steam steel steep steer stem step stick still sting stir stock stomach stone stood stop store storm story stove straight strange strategy straw stream street strength stress stretch strict strike string strip stroke strong structure struggle student studio study stuff stupid style subject submit substance succeed success such sudden suffer sugar suggest suit summer super supply support suppose sure surface surprise surround survey survive suspect sustain swear sweat sweep sweet swim swing switch symbol symptom system table tackle tail take tale talent talk tall tank tape target task taste teach teacher team tear technical technique technology teen tell temperature temple temporary tend tennis tension tent term terrible test text than thank that their them theme themselves then theory there these they thick thin thing think third thirty this thorough those though thought thousand threat three throat through throw thumb thus ticket tide tie tight till time tiny tired tissue title toast today together toilet told tomato tomorrow tone tongue tonight tool tooth topic total touch tough tour toward tower town trace track trade tradition traffic tragedy trail train transfer transform translate transport travel treat tree trend trial tribe trick trip troop trouble truck true truly trunk trust truth try tube tune turn twelve twenty twice twin two type typical ugly ultimate unable uncle under understand unfortunately uniform union unique unit united universe university unknown unless unlike until upon upper upset urban urge use used useful user usual utility vacation valley valuable value various vary vast vegetable vehicle venture verb very victim victory video view village violin violence virtual virtue virus visible vision visit visual vital voice volume vote voyage wage wait wake walk wall wander want warm warn wash waste watch water wave weak wealth weapon wear weather web wedding week weekend weigh weight welcome well west western what whatever wheel when where whether which while whisper white whole whom whose why wide widely wife wild will wind window wine wing winner winter wipe wire wise wish with withdraw within without witness woman wonder wonderful wood wooden word work worker world worry worth would wound wrap write writer wrong yard year yellow yesterday yet yield young your youth zero zone".split(" "),
  ),
  6: new Set(
    "abroad absent absorb accept access accuse across action active actual advice advise affair affect afford afraid agency agenda amount amuse ancient anger angle angry animal ankle annoy annual another answer anxiety anxious apart apology appear apple apply appoint approve argue arise around arrange arrest arrive arrow article artist ashamed aside asleep aspect assault assert assess asset assign assist assume assure attach attack attempt attend attitude attract auction audio audit author autumn avenue average avoid awake award aware awful baggage balance banana bargain barrel barrier basket battle beach beauty become behalf behave behind belief belong benefit beside better beyond bitter branch breath breeze bridge bright broken bronze bubble bucket budget burden butter button cable camera cancel cancer candle candy cannot canvas capable capital captain carbon career careful cargo carpet carry castle catch cause ceiling center century chain chair chance change chaos chapter charge charm chart chase cheap check cheek cheese chest chicken choice choose church circle citizen civil claim class clean clear clerk clever click client cliff climb clock close cloth cloud coach coast coffee collar collect college colony color column combat comfort comic command comment common company compare compete complete complex compose computer concept concern concert conclude conduct confirm conflict connect consider consist constant contact contain content contest context control copper corner correct cotton couch could count country county couple courage course court cousin cover crack craft crash crazy cream create credit creek crime crisis critic cross crowd crown crucial crude cruel crush culture curious current curtain curve custom cycle daily damage dance danger daughter debate decide declare decline defeat defend define degree delay deliver demand depend deposit depth deputy derive describe desert design desire despite detail detect develop device devil diagram dialogue diamond differ digital dinner direct dirty discover discuss disease dismiss display distance distant distinct district divide divine doctor dollar domain double doubt dozen draft drain drama dream dress drift drill drink drive driver during eager eagle early earn earth easily economy editor effect effort either elbow elder elect elegant element embark embrace emerge emotion employ empty enable enemy energy engage engine english enjoy enough enter entire entry equal error escape essay estate estimate ethics evening event every evidence exact examine example exceed except exchange excite excuse exercise exhibit exist expand expect expense expert explain explode explore export expose express extend extra factor faith family famous fancy fashion father fault favor feast feature fellow female fiction field fierce fifteen figure final finance finger finish firm first fitness flame flash flavor fleet flesh flight float flood floor flour flower fluid focus follow forest forget formal format former forth fortune forward found frame france freedom freeze french frequent fresh friend frost fruit function future galaxy gallery garden gather gender general genius genre gentle genuine gesture ghost giant glance glass global glory glove golden govern grace grade grain grand grant grape graph grasp grass grateful grave great green greet grief grind grocery ground group growth guard guess guest guide guilt guitar habit handle happen happy health healthy heart heaven heavy height hello hidden history hobby holiday hollow honest honey honor horizon horror horse hospital hotel however human humor hundred hurry hurt husband ideal identify ignore image imagine impact imply import impose improve include income indeed index indicate indoor industry infant infect inform initial injury inner input insect inside insight insist inspire install instance instead instrument insult insurance intend intense interest internal introduce invent invest invite involve island issue itself jacket january journey journal joy judge juice junior justice justify kitchen knife knock knowledge label labor ladder landscape language largely laser later laugh launch lawyer layer leader league learn leather leave lecture legal legend lemon length lesson letter level library license light likely limit liquid listen literature little local locate logic lonely loose loyal lucky luggage lunch machine magazine magic maintain major manage manner march margin market marry master match material matter maybe mayor measure media medical medium member memory mental mention message metal meter method middle might minute mirror mission mistake model modern modest modify moment money monitor month moral morning mother motion motor mount mountain mouse mouth movie multiple murder muscle museum music mutual myself mystery narrow nation native natural nature nearly necessary needle negative neighbor neither nerve network neutral never notice notion nuclear number nurse object observe obtain obvious occasion occur ocean offer office officer official often once only onto open operate opinion oppose option orange order ordinary organ organic origin otherwise ought outcome outer output outside overall owner package palace panel panic paper parent participate particular partner party passage passenger passion patience patient pattern pause peace peanut pencil people pepper perfect perform perhaps period permanent permit person personal perspective phase phone photo phrase physical piano picture piece pilot pioneer pitch place plain plane planet plant plastic plate platform player pleasant please pleasure plenty pocket poetry point poison police policy political politics pollution popular population position positive possess possible potato potential pound powder power practical practice praise precise predict prefer prepare present president press pressure pretty prevent previous price pride priest primary prime prince print prior prison private prize probably problem procedure proceed process produce product profession profit program progress project promise promote prompt proof proper property proposal propose protect proud prove provide public publish pulse punish purchase purpose pursue quality quarter queen question quick quiet quite quote radio raise range rapid rather reach react ready real reality realize really reason receive recent recognize recommend record recover reduce refer reflect reform refuse regard region register regular reject relate relation relative relax release relevant relief religion rely remain remark remember remind remote remove repair repeat replace reply report represent request require rescue research resist resolve resource respect respond response responsible restaurant result retain retire return reveal revenue review reward rich right river romantic rough round route royal rule rural safe salad salary sample satellite satisfy sauce scale scare scene schedule scheme school science scientific scientist scope score scrap scream screen script search season second secret section secure select sense sensitive sentence separate sequence series serious serve service session settle seven several severe shade shadow shake shall shame shape share sharp sheep sheet shelf shell shelter shift shine shirt shock shoe shoot shore short should shoulder shout shower sick sight signal silent silver similar simple since single sister situation skill sleep slice slide slight slow small smart smell smile smoke smooth snake soccer social society solid solution solve somebody someone something sometimes sorry sort soul sound soup source south space spare speak special specific speech speed spell spend sphere spill spirit spite split sponsor spoon sport spray spread spring square squeeze stable staff stage stain stair stand standard stare start state statement station stay steady steak steal steam steel steep steer stick still sting stock stomach stone stood stop store storm story stove straight strange strategy straw stream street strength stress stretch strict strike string strip stroke strong structure struggle student studio study stuff stupid style subject submit substance succeed success sudden suffer sugar suggest summer super supply support suppose surface surprise surround survey survive suspect sustain swear sweat sweep sweet swing switch symbol symptom system table tackle talent target taste teach teacher team technical technique technology temperature temple temporary tennis tension term terrible test thank their theme themselves theory there these thick thing think third thirty thorough though thought thousand threat three throat through throw thumb ticket tight till time tiny tired tissue title toast today together toilet tomato tomorrow tongue tonight tool tooth topic total touch tough tour toward tower trace track trade tradition traffic tragedy trail train transfer transform translate transport travel treat trend trial tribe trick troop trouble truck truly trunk trust truth tube tune turn twelve twenty twice typical ultimate unable uncle under understand unfortunately uniform union unique united universe university unknown unless unlike until upper upset urban useful utility vacation valley valuable value various vary vegetable vehicle venture victim victory video village violin violence virtual virtue virus visible vision visit visual vital voice volume vote voyage wage wander want warm warn waste watch water weak wealth weapon wear weather wedding weekend weigh weight welcome western whatever wheel where whether which while whisper white whole whose wide widely wife wild window winner winter wipe wire wise wish with withdraw within without witness woman wonder wonderful wooden worker world worry worth would wound wrap write writer wrong yellow yesterday yield young youth".split(" "),
  ),
};

// --- helpers ---------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// The changed letter between two words that differ in exactly one place.
function changedLetter(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return b[i];
  }
  return "";
}

function differsByOne(a, b) {
  if (a.length !== b.length) return false;
  let diffs = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diffs++;
  return diffs === 1;
}

// --- load and pool the dictionary ------------------------------------------

const raw = readFileSync(WORDS_PATH, "utf8");
const quoted = [...raw.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
const byLen = { 4: new Set(), 5: new Set(), 6: new Set() };
for (const w of quoted) {
  if (w.length >= 4 && w.length <= 6) byLen[w.length].add(w);
}
const words = {
  4: [...byLen[4]].sort(),
  5: [...byLen[5]].sort(),
  6: [...byLen[6]].sort(),
};
console.log(
  `dictionary pooled: 4-letter ${words[4].length}, 5-letter ${words[5].length}, 6-letter ${words[6].length} (total ${words[4].length + words[5].length + words[6].length})`,
);

// --- neighbour index + BFS -------------------------------------------------

function buildIndex(list) {
  const index = new Map();
  for (const w of list) {
    for (let i = 0; i < w.length; i++) {
      const key = w.slice(0, i) + "*" + w.slice(i + 1);
      let bucket = index.get(key);
      if (!bucket) index.set(key, (bucket = []));
      bucket.push(w);
    }
  }
  return index;
}

function neighbours(word, index) {
  const out = new Set();
  for (let i = 0; i < word.length; i++) {
    const bucket = index.get(word.slice(0, i) + "*" + word.slice(i + 1));
    if (bucket) for (const w of bucket) if (w !== word) out.add(w);
  }
  return [...out];
}

function bfsDistances(target, index) {
  const dist = new Map([[target, 0]]);
  const queue = [target];
  for (let head = 0; head < queue.length; head++) {
    const w = queue[head];
    const d = dist.get(w);
    for (const n of neighbours(w, index)) {
      if (!dist.has(n)) {
        dist.set(n, d + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

// --- code-path search -------------------------------------------------------
// Depth-first walk from `start` toward `target` along BFS-shortest edges.
// `prefixes` holds every prefix of every code word of length `par`, so a
// partial changed-letter sequence that cannot begin a real code word is
// abandoned at once. Returns the first full path found, or null.
function findCodePath(start, target, par, dist, index, prefixes, rand, budget) {
  const path = [start];
  const letters = [];
  let nodes = 0;
  function step(word) {
    if (nodes++ > budget) return null;
    const d = dist.get(word);
    if (d === 0) return path.slice(); // reached the target: letters spell a code word
    if (d === undefined) return null;
    const cands = neighbours(word, index).filter((n) => dist.get(n) === d - 1);
    shuffleInPlace(cands, rand);
    for (const next of cands) {
      const letter = changedLetter(word, next);
      const trial = letters.join("") + letter;
      if (!prefixes.has(trial)) continue;
      letters.push(letter);
      path.push(next);
      const found = step(next);
      if (found) return found;
      path.pop();
      letters.pop();
    }
    return null;
  }
  const found = step(start);
  if (!found) return null;
  return { path: found, code: found.slice(1).reduce((acc, w, i) => acc + changedLetter(found[i], w), "") };
}

// --- main ------------------------------------------------------------------

const startedAt = Date.now();
const picked = { 4: [], 5: [], 6: [] };

for (const len of [4, 5, 6]) {
  const list = words[len];
  const index = buildIndex(list);
  // Prefixes of every possible code word of this par-length: note the code
  // word's length equals par, and par ranges 4-6, so build one prefix set
  // per par from the pooled words of that length.
  const prefixesByPar = {};
  for (const par of [4, 5, 6]) {
    const set = new Set();
    for (const w of words[par]) {
      for (let i = 1; i <= par; i++) set.add(w.slice(0, i));
    }
    prefixesByPar[par] = set;
  }
  const codeSetByPar = {};
  for (const par of [4, 5, 6]) codeSetByPar[par] = new Set(words[par]);

  const candidates = [];
  const rand = mulberry32(0xC0DE + len);
  const targets = shuffleInPlace([...list], mulberry32(0x7A9 + len));
  outer: for (const target of targets) {
    if (Date.now() - startedAt > TIME_BUDGET_MS) break;
    if (candidates.length >= MAX_CANDIDATES_PER_LEN) break;
    const dist = bfsDistances(target, index);
    const starts = [];
    for (const [w, d] of dist) if (d >= 4 && d <= 6) starts.push(w);
    shuffleInPlace(starts, rand);
    for (const start of starts) {
      if (candidates.length >= MAX_CANDIDATES_PER_LEN) break outer;
      if (Date.now() - startedAt > TIME_BUDGET_MS) break outer;
      const par = dist.get(start);
      const budget = len === 6 ? 8000 : MAX_DFS_NODES_PER_PAIR;
      const found = findCodePath(
        start,
        target,
        par,
        dist,
        index,
        prefixesByPar[par],
        rand,
        budget,
      );
      if (!found) continue;
      if (!codeSetByPar[par].has(found.code)) continue;
      // A code that IS the target (or the start) is a degenerate climb:
      // the path just spells the word it lands on. Skip it.
      if (found.code === target || found.code === start) continue;
      candidates.push({ start, target, par, code: found.code, len, path: found.path });
    }
  }
  console.log(`length ${len}: ${candidates.length} candidate climbs with a real code word`);

  // Rank: common code first, then common start/target, then par spread.
  const common = COMMON[len] || new Set();
  const scored = candidates.map((c) => ({
    ...c,
    score:
      (common.has(c.code) ? 0 : 4) +
      (common.has(c.start) ? 0 : 2) +
      (common.has(c.target) ? 0 : 1),
  }));
  // Pick round-robin across pars 4, 5, 6 so the map is not all one par.
  const byPar = { 4: [], 5: [], 6: [] };
  for (const c of scored) byPar[c.par].push(c);
  for (const par of [4, 5, 6]) byPar[par].sort((a, b) => a.score - b.score);
  const usedCodes = new Set();
  const usedStarts = new Set();
  const usedTargets = new Set();
  const want = WANT[len];
  let guard = 0;
  while (picked[len].length < want && guard++ < 10000) {
    let progressed = false;
    for (const par of [4, 5, 6]) {
      if (picked[len].length >= want) break;
      const next = byPar[par].find(
        (c) => !usedCodes.has(c.code) && !usedStarts.has(c.start) && !usedTargets.has(c.target),
      );
      if (!next) continue;
      usedCodes.add(next.code);
      usedStarts.add(next.start);
      usedTargets.add(next.target);
      picked[len].push(next);
      progressed = true;
    }
    if (!progressed) break;
  }
  console.log(`length ${len}: picked ${picked[len].length} (want ${want})`);
}

const all = [...picked[4], ...picked[5], ...picked[6]];
console.log(`total picked: ${all.length} (minimum ${MIN_TOTAL})`);

// --- verify every shipped climb from scratch -------------------------------
let bad = 0;
for (const c of all) {
  const list = words[c.len];
  const index = buildIndex(list);
  const dist = bfsDistances(c.target, index);
  const okPar = dist.get(c.start) === c.par;
  let okPath = c.path.length === c.par + 1 && c.path[0] === c.start && c.path[c.par] === c.target;
  let code = "";
  if (okPath) {
    for (let i = 0; i < c.par; i++) {
      if (!differsByOne(c.path[i], c.path[i + 1])) { okPath = false; break; }
      code += changedLetter(c.path[i], c.path[i + 1]);
    }
  }
  const okCode = okPath && code === c.code && new Set(words[c.par]).has(c.code);
  if (!okPar || !okPath || !okCode) {
    bad++;
    console.log(`  BAD CLIMB: ${JSON.stringify(c)} par=${okPar} path=${okPath} code=${okCode} (recomputed "${code}")`);
  }
}
if (bad > 0) {
  console.error(`${bad} shipped climb(s) failed verification — aborting`);
  process.exit(1);
}
if (all.length < MIN_TOTAL) {
  console.error(`only ${all.length} climbs verified, need at least ${MIN_TOTAL} — aborting`);
  process.exit(1);
}

// --- write towers.js --------------------------------------------------------
const header = `// CODE TOWER — climb data (generated).
// Generated by tools/generate.mjs from game/src/words.js. Every climb was
// verified at build time: BFS par recomputed, the code path is a real
// ladder with one letter changed per rung, and the changed letters spell
// the code word. The game re-verifies every climb at load and hides any
// that fail (fail-soft), so a broken climb is never shown broken.
export const TOWERS = [
`;
const rows = all.map(
  (c) =>
    `  { start: ${JSON.stringify(c.start)}, target: ${JSON.stringify(c.target)}, par: ${c.par}, code: ${JSON.stringify(c.code)}, len: ${c.len}, path: [${c.path.map((w) => JSON.stringify(w)).join(", ")}] },`,
);
const footer = `];
export const TOWER_COUNT = TOWERS.length;
`;
writeFileSync(OUT_PATH, header + rows.join("\n") + "\n" + footer);
console.log(`wrote ${OUT_PATH}: ${all.length} climbs`);
for (const c of all) {
  console.log(`  ${c.len}L par${c.par} ${c.start} -> ${c.target}  code ${c.code.toUpperCase()}  (${c.path.join(" > ")})`);
}
