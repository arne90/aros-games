import { randomInt } from 'crypto';

/** Fictional intros for the Zero Day storyteller. Theme and tension only. */
export const STORIES: readonly string[] = [
  'A regional bank still runs its core ledger on Java 8, and nobody remembers who wrote the batch jobs. Payday is tomorrow, and someone in this room already knows how thin the floor is.',
  'A children\'s hospital has a patient portal held together by a forgotten plugin. If it stalls, the night shift is flying blind until sunrise.',
  'A small-town power co-op trusts a dashboard nobody has updated since the founder retired. The grid hums along, but one wrong whisper could turn the lights off across three counties.',
  'An airline\'s check-in system relies on a vendor library no one dares touch. Thousands are queuing at the gates, and the clock is already ticking.',
  'A city water utility monitors its pumps with software older than the interns. The reservoir is full, the alarms are quiet, and that is exactly what worries you.',
  'A famous streaming service ships on Fridays, always on Fridays. This week, the release candidate has a guest it did not invite.',
  'A university research lab guards ten years of unpublished results behind a shared password. The grant review is Monday, and trust is already thin.',
  'A grocery chain\'s loyalty app stores everyone\'s habits and nobody\'s secrets well. Black Friday starts at midnight, and the servers are already sweating.',
  'A shipping port schedules its cranes with a spreadsheet macro from 2009. Hundreds of containers wait, and one bad cell could freeze the whole harbor.',
  'A beloved indie game studio is days from launch with an unreviewed login service. Fans are hyped, the servers are open, and not everyone online is a fan.',
  'A national library digitized its archive on a server that was supposed to be temporary. The temporary part ended eleven years ago.',
  'A ride-share startup pushed a hotfix at 3 a.m. and went home proud. By breakfast, one of the reviewers will wish they had asked more questions.',
  'A cathedral\'s bell tower is controlled by a tablet bolted behind the organ. Sunday service is packed, and the tablet has not been patched since the last pope.',
  'A pharmaceutical firm keeps its trial data in a legacy database with a very cheerful default config. The announcement is next week, and so is the leak, unless you act.',
  'A mid-sized insurer approves claims through a workflow engine nobody fully understands. A storm is rolling in, and the queue is about to triple.',
  'A tiny coffee-chain franchise runs its payments off a mislabeled router. It is only coffee, until it is everyone\'s card numbers.',
  'A stock exchange\'s order gateway has one undocumented admin path. The opening bell is in six hours, and rumors are already moving prices.',
  'A smart-home company\'s doorbells chime in forty countries on one cloud console. Someone has found the console, and someone else is pretending they have not.',
  'A county election office tallies results on a single aging workstation. Nobody is cheating yet, but everybody is suspicious.',
  'A railway signaling firm is migrating to new software, halfway, with the old and new both running. The seams are where the trouble lives.',
  'An online bookstore\'s search box trusts too much of what people type. The holiday rush has begun, and the gifts are not going to wrap themselves.',
  'A cruise line\'s onboard Wi-Fi shares a network with the navigation display. The ship is somewhere in the Atlantic, and the captain wants answers.',
  'A prestigious law firm\'s document vault has a lazy permissions model. A merger is pending, and somebody has already read the term sheet.',
  'A space agency contractor ships firmware updates over an old signing process. The satellite passes overhead in ninety minutes and will not wait for a committee.',
  'A telehealth startup went from ten users to ten million overnight. The security review is still on the roadmap, somewhere after the confetti.',
  'A museum\'s ticketing portal sells out in minutes and runs on a prototype. The new exhibit opens tomorrow, and so does the attack surface.',
  'A fast-food chain\'s kiosk software ignores a lot of edge cases. Lunch rush is the worst possible time to find one.',
  'A national tax portal opens for filing in the morning on infrastructure that has barely been tested. Millions of people are about to hand it their lives.',
  'A hotel group\'s key-card system was installed by the lowest bidder. Fifteen hundred rooms are booked, and all of them have a door.',
  'A crypto exchange promised an audit "very soon" for two years. The audit is finally here, and so is something else.',
  'A school district\'s grading system is one forgotten service account away from chaos. Report cards go home Friday, and the whole district is watching.',
  'A weather service\'s forecast API feeds half the apps in the country. A hurricane is coming, and trust in the data is all it has.',
  'A robotics warehouse hums along with a fleet controller no one has audited. Every package in the building is on a deadline.',
  'A charity\'s donation site has a quiet bug in its checkout flow. It is the biggest fundraising night of the year, and the goodwill is real.',
  'A music festival\'s wristband system links payments to identity. Eighty thousand fans are arriving, and the stage lights are warming up.',
  'A defense subcontractor\'s intern account has more access than anyone will admit. The audit is Thursday, and the intern is on vacation.',
  'A small airline\'s maintenance logs live in an app with no second reviewer. The planes fly in the morning, and that is the whole problem.',
  'A newspaper\'s publishing system lets anyone with a badge edit anything. A big story drops at dawn, and someone wants it to read differently.',
  'A fertility clinic\'s records system is old, quiet, and extremely private. The stakes here are measured in families, not dollars.',
  'A video-call platform shipped a screen-sharing feature before its threat model was finished. Every board meeting on the planet is a potential audience.',
  'A mining company\'s remote-control gear speaks an ancient protocol that trusts everyone. The shafts are deep, and the signals are not authenticated.',
  'A parking authority\'s payment app handles millions of tickets on a free-tier database. The city is angry already, and about to be angrier.',
  'A boutique bank\'s mobile app launched with great reviews and one terrible assumption. The reviews have not noticed yet.',
  'An energy trader\'s pricing engine updates every second from a feed nobody verifies. A single bad number could move a billion dollars before lunch.',
  'A dating app\'s "verified" badge is a little too easy to earn. Trust is the product, and it is running low.',
  'A national census website opens to the public at noon with a tired load balancer. Every household is about to knock at once.',
  'A fleet of delivery drones takes orders from a console with a shared login. The sky is crowded, and the console is open.',
  'A lighthouse museum modernized its alarms with a cheap IoT kit. It is a small stage, but the cameras are rolling and the press is here.',
  'A regional telecom\'s billing system has a nightly job that nobody dares reboot. Tonight it is the only thing standing between you and an outage.',
  'A video game tournament\'s bracket server holds a million-dollar prize pool. The finals start in an hour, and a rival is very motivated.',
  'A government archive digitizes old treaties on forgotten servers. The history is priceless, and the backups are, optimistically, theoretical.',
  'A vaccine distributor tracks cold-chain data through a fragile dashboard. A warm alert at the wrong time would spoil more than numbers.',
  'A fashion retailer\'s flash sale starts at nine on an untested checkout. The hype is huge, and the margin for error is tiny.',
  'A freight railway\'s scheduling bot learned its habits ten years ago. It has never been surprised, which is about to change.',
  'A podcast network\'s ad platform pays out in real time with light fraud checks. Money moves fast here, and so do the people watching it.',
  'A planetarium\'s dome software was written by one very talented contractor. He left no documentation, and the show must go on.',
  'A national park\'s reservation system caps out at a few thousand users. Summer is here, and the permit lottery just opened.',
  'A stadium\'s turnstiles talk to a ticket server held together with good intentions. Kickoff is in twenty minutes, and the line is around the block.',
  'A family-owned pharmacy chain finally moved to the cloud last week. The cloud, it turns out, has opinions about default settings.',
  'A semiconductor plant\'s production line reports to a cheerful web dashboard. A wrong tweak means a million wafers of regret.',
  'A neighborhood bank co-op is rolling out its first online banking site. The ribbon is cut, the doors are wide open, and nobody checked the locks twice.',
  'A rocket startup\'s telemetry stream is shared with every investor on the call. Launch is tomorrow, and one of those investors is not an investor.',
  'A tax-prep franchise stores last year\'s returns on the front-desk computer. It is deadline week, and every customer is stressed.',
  'A wind farm\'s turbines answer to a controller that trusts the local network. The local network, unfortunately, includes the guest Wi-Fi.',
  'A cloud storage startup promises "military-grade" everything. The marketing is flawless, and the engineering is a different story.',
  'A national lottery\'s draw software runs on a machine with a very old clock. The jackpot is enormous, and fairness is the entire product.',
  'A smart-city traffic grid learns from cameras nobody reviews. Rush hour is approaching, and every light is listening.',
  'A tiny open-source project underpins half the internet and is maintained by one tired volunteer. Today a very friendly stranger offered to help.',
  'A film studio\'s unreleased blockbuster sits on a render farm with weak internal walls. The premiere is Friday, and spoilers are the least of it.',
  'A relief agency\'s supply tracker keeps dozens of convoys on schedule. Every minute of delay is measured in meals not delivered.',
  'A private equity firm\'s data room has one too many guest links. The deal closes at dawn, and someone is reading ahead.',
  'An orbital tourism company took pre-orders on a hurried web store. The first passengers fly soon, and so does the rumor mill.',
  'A federal job board holds résumés for ten million applicants behind a creaky login. It is mostly quiet, which is exactly when trouble arrives.',
  'A dairy cooperative\'s milking robots call home to a server in someone\'s garage. The cows do not know, but the margin on every liter does.',
  'A mobile carrier\'s support chat can reset almost anything with the right words. The right words are going around.',
  'A chess platform\'s anti-cheat module is more suspicious than secure. The championship is live, and every move is being scrutinized.',
  'A sleepy county library lends out e-books through a vendor portal. It also, quietly, stores a decade of reader histories.',
  'A trucking company\'s GPS portal shows every load in real time. The drivers are on the road, and so are the people watching them.',
  'A hospital\'s infusion pumps are on a network with the vending machines. The nurses are exhausted, and the patch window keeps getting postponed.',
  'A crowdfunding site is hours from the biggest campaign in its history. The creator is thrilled, the code is untested, and the donors are many.',
  'A big-box retailer\'s inventory API is generous with what it returns. The holiday forecast depends on it, and so does your sleep.',
  'A remote island\'s only ferry booking site runs on a hobbyist\'s server. It is small, it is vital, and the next boat leaves at six.',
  'A tire manufacturer\'s ERP was patched this morning, mostly. The assembly lines never stop, and neither does the pressure from above.',
  'A video-editing app\'s plugin store accepts nearly anything. Creators trust it, and one popular plugin just got an update nobody asked for.',
  'A national broadcaster is about to air a live debate through an aging production system. The studio is lit, the audience is waiting, and so is a saboteur.',
  'A boutique hotel\'s booking engine is a weekend project that grew up too fast. The wedding party arrives tomorrow with a lot of guests.',
  'A seed bank backs up its catalog to a very trusting server. The vault is cold and safe, but the inventory list is a different matter.',
  'A language-learning app\'s streaks are sacred and its servers are fragile. Millions of users will notice an outage in under a minute.',
  'A supply-chain startup\'s dashboard shares one API key across three teams. Everyone swears it is fine, and the key has been seen in places.',
  'A courthouse\'s e-filing portal is a patchwork of vendors. A major case lands tomorrow, and the deadline is not negotiable.',
  'A fitness tracker\'s cloud keeps every route its users ever ran. It is a lot of friendly maps, and some of them end at very sensitive doors.',
  'A subway system moves its fare gates to a new platform overnight. The commuters are patient until they are not.',
  'A university\'s admissions portal opens decisions at midnight. Hundreds of thousands of hearts are on the line, and the database is the lone guardian.',
  'A cargo airline\'s manifest system trusts its own scanners completely. The pallets are loaded, the engines are warming, and one entry looks wrong.',
  'A museum of antiquities lends a priceless artifact to a partner whose network is a mystery. The paperwork is fine, but the connection is not.',
  'A medical-device maker ships an update server with one lazy checklist item. Ten thousand devices will check in tonight.',
  'A mountain ski resort\'s lift software has never been wrong, which is its only defense. Opening day is tomorrow, and the slopes are full.',
  'A payment processor\'s "temporary" test endpoint has been live for six years. Tonight, someone remembered it exists.',
  'A volunteer fire department\'s dispatch app was written by a member\'s nephew. It works great until it does not, and that is the worry.',
  'A research telescope shares its data link with the cafeteria network. A once-in-a-century signal arrives tonight, and so does an uninvited listener.',
];

const HISTORY_WINDOW = 10;

export function pickStory(recent: readonly number[]): { id: number; text: string } {
  const excluded = new Set(recent.slice(-HISTORY_WINDOW));
  const candidates: number[] = [];
  for (let i = 0; i < STORIES.length; i++) if (!excluded.has(i)) candidates.push(i);
  const pool = candidates.length > 0 ? candidates : STORIES.map((_, i) => i);
  const id = pool[randomInt(pool.length)];
  return { id, text: STORIES[id] };
}

export type NarratorMoment =
  | 'debate'
  | 'vote_reveal'
  | 'claims'
  | 'last_words'
  | 'first_patch'
  | 'first_exploit'
  | 'chaos'
  | 'lockout'
  | 'danger_zone'
  | 'white_win'
  | 'black_win';

const NARRATION: Record<NarratorMoment, readonly string[]> = {
  debate: ['The floor is open. Trust is up for review.'],
  vote_reveal: ['The last ballot clicks into place.'],
  claims: ['The policy is on the books. The story is still up for debate.'],
  last_words: ['One voice cuts through the room before the terminal goes quiet.'],
  first_patch: [
    'The first patch lands. Somewhere, an engineer exhales.',
    'A fix goes in, and the system breathes a little easier.',
    'First blood for the defenders: one hole sealed.',
    'The change is merged. Whether it is clean remains to be seen.',
    'A patch ships. Cautious optimism fills the room.',
    'Green checkmarks, for now. Nobody trusts them yet.',
    'The defenders score first, and the logs look calmer.',
  ],
  first_exploit: [
    'An exploit lands. The first crack shows.',
    'Something slipped through. Check the logs, and check your friends.',
    'The alarm chirps once. It was not a false one.',
    'First breach of the night, and the room goes quiet.',
    'A door that should be locked is not. Who left it open?',
    'The system flinches. Someone here planned that.',
    'An exploit goes live, and the clock gets louder.',
  ],
  chaos: [
    'Chaos takes the wheel. Nothing is where you left it.',
    'The rules bend, the dashboards flicker, and nobody is sure what is real.',
    'Everything is on fire, but in a surprisingly creative way.',
    'Chaos rolls in uninvited and rearranges the furniture.',
    'The system shrugs off its manual and improvises.',
    'Logs scramble, alerts multiply, and the plan goes out the window.',
    'A burst of Chaos, and every assumption wobbles.',
    'Static fills the room. Adapt quickly.',
  ],
  lockout: [
    'An account is locked out. The door closes, and the silence begins.',
    'Access revoked. From here, they watch and say nothing.',
    'Another seat goes dark. The rest of you carry on.',
    'Lockout confirmed. No words, no signals, no hints.',
    'The session ends for one of you. Their lips are sealed.',
    'A player steps out of the game. The table keeps its secrets.',
    'The login screen blinks and refuses. Observers only from here.',
  ],
  danger_zone: [
    'Three exploits deep. Root is within reach.',
    'The danger zone: one more breach and the system is gone.',
    'Three holes in the wall, and the wall is getting thin.',
    'Alarms are red. The next exploit could be the last.',
    'Root access is one slip away. Choose carefully.',
    'The defenders are cornered, and every vote matters now.',
    'Three exploits. The system is on the edge.',
    'Every second counts. Root is knocking.',
  ],
  white_win: [
    'The system holds. The White Hats ship the day.',
    'Defense wins. The sun rises on a secure network.',
    'The incident closes with no breach beyond the first. Well played, White Hats.',
    'The adversaries are out of moves, and the defenders stay standing.',
    'Root stays safe. The White Hats take the win.',
    'The postmortem will be short and proud. White Hats prevail.',
    'The patch holds, the logs are clean, and the Black Hats go home empty-handed.',
  ],
  black_win: [
    'Root access achieved. The Black Hats own the night.',
    'The system falls. Every door is open now.',
    'Game over for the defenders, and the postmortem will be long.',
    'The breach is complete, and the Black Hats take the win.',
    'It was inside the room the whole time. The Black Hats prevail.',
    'The final exploit lands, and the lights go out.',
    'Total compromise. The Black Hats walk out with everything.',
  ],
};

export function pickNarration(moment: NarratorMoment): string {
  const lines = NARRATION[moment];
  return lines[randomInt(lines.length)];
}
