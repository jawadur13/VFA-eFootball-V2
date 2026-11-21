"use client";
import { useLang } from "@/lib/use-lang";

export type { Lang } from "@/lib/lang";
import type { Lang } from "@/lib/lang";
const BN = "০১২৩৪৫৬৭৮৯";
export const digits = (s: string, lang: Lang) => (lang === "bn" ? s.replace(/\d/g, (d) => BN[+d]) : s);

export const L = {
  en: { live: "Live", paused: "Paused", sold: "Sold", unsold: "Unsold", noAuction: "There is no auction right now.",
    current: "Current bid", leading: "Leading", noBids: "No bids yet", prev: "Last season", didntPlay: "Didn't play last season",
    clubs: "Clubs", money: "Money left", maxBid: "Max bid", squad: "Squad", gk: "GK", bids: "Latest bids",
    next: "Next player in a moment", ended: "The auction has finished.", switchTo: "বাংলা", byAdmin: "by admin",
    title: "Season 09 Auction", retry: "Retry", loadError: "Could not load the auction.", liveDown: "Live updates are unavailable — refreshing every few seconds.", refreshFailed: "Could not refresh — retrying.", gkNeeded: "goalkeeper needed (2 required)", gkDone: "goalkeepers complete",
    leads: "leads",
    soon: "Starting soon", soonLead: "The admin will start the auction. This page goes live by itself — no need to refresh.",
    startsOn: "Starts {when} (Bangladesh time)", howToJoin: "How to join: managers and visitors",
    perPlayer: "seconds per player", stepLabel: "bid step", kept: "Kept players", pool: "Player pool", all: "All",
    search: "Search players", noMatch: "No player matches.", players: "players", noKept: "No kept players yet.", otherCat: "Other", category: "Category",
    bid: "Bid", notStarted: "Not started", finishedShort: "Auction finished", waiting: "Waiting for the next player",
    timeUp: "Time is up", youLead: "You lead at", outbidBy: "Outbid — {amount} CR by {club}",
    gkOnlySlots: "Your last slots are for goalkeepers", nextValid: "Next valid bid is {amount} CR",
    aboveMax: "Above your max ({amount} CR)", belowNext: "{label} is below the next valid bid ({amount} CR)",
    aboveMaxFor: "{label} is above your max ({amount} CR)", bidFailed: "That bid did not go through. Try again.",
    connection: "Could not place the bid. Check your connection and try again.", notInAuction: "Your club is not in this auction.",
    alreadyLeading: "You are already the highest bidder.", secShort: "s", loading: "Loading the auction…",
    legend: "Money left · Max bid you can place now · Squad /24 · Goalkeepers /2", was: "was",
    undoConfirm: "Undo the sale of {player} to {club} for {amount} CR? The player comes up again.",
    undoNewer: "A newer sale came in — close and check before undoing.",
    undoTitle: "Undo last sale?", undoAction: "Undo sale", undoing: "Undoing…", undoDone: "Sale undone. The player comes up again.",
    finishTitle: "Finish the auction?", finishBody: "Bidding stops for everyone. Until the squads are confirmed, you can reopen it from the review.",
    finishAction: "Finish auction", finishing: "Finishing…",
    // The partner (src/lib/sponsor.ts). {name} is the brand, always in Latin.
    partnerBar: "Season 09 Auction · Official partner:", partnerCta: "Manage your money with {name} →",
    partnerLabel: "Official partner", partnerLegend: "Budgets tracked with {name} · Official partner",
    partnerSold: "Official partner · {name}", newTab: "(opens in a new tab)",
    // Pool search (U1a). {shown}/{total} go through digits().
    searchCount: "{shown} of {total}",
    // My shortlist (U1b). Saved per device; {name} is the player, {n} goes through digits().
    star: "Add {name} to my shortlist", shortlist: "My shortlist", view: "Show", allPlayers: "All players",
    shortlistEmpty: "No one on your shortlist yet. Tap ★ next to a player to add them.",
    shortlistDevice: "Saved on this device only.", upNext: "Up next", comesUpIn: "Comes up in about {n} players",
    comesUpIn1: "Comes up in about 1 player", onSale: "On sale now", withdrawn: "Withdrawn", keptBy: "Kept by {club}",
    onShortlist: "On your shortlist", orderLater: "The selling order shows here once the auction starts.",
    // Coming up next (U1c).
    nextUp: "Next up", queueEmpty: "No more players in the queue.",
    // Outcome chips and club squads (U1e).
    outcome: "Outcome", squadTitle: "{club} squad", openSquad: "Open {club} squad",
    squadHint: "Tap a club to see its squad.", noSquad: "No players yet.", keptTag: "Kept",
    // U1 review fixes.
    notSold: "Not sold", showPool: "Show the pool ({n})", hidePool: "Hide the pool",
    // My club; remembered pool chips (U4).
    yourClub: "Your club", filtersRestored: "Filters restored", resetFilters: "Reset",
    // My shortlist saved to a manager's account (0054). {name} is the player.
    shortlistAccount: "Saved to your account — the same on every device.", notSaved: "Not saved — try again",
    notSavedFor: "{name}: not saved — try again",
    // Shortlist insights: the heads-up, the outcome tally and chips, position cover, the recap. {n}/{m} go through digits().
    nearestStarred: "From your shortlist: {name}, in about {n} players", nearestStarred1: "From your shortlist: {name}, in about 1 player",
    nearestNext: "From your shortlist: {name} is up next", starredLive: "{name} from your shortlist is on sale now",
    toCome: "To come", tallyToCome: "{n} to come", tallySold: "{n} sold", tallyToMe: "{n} to your club", tallyUnsold: "{n} not sold",
    tallyKept: "{n} kept", stillToBuy: "Still to buy", gkGapClub: "Your club still needs {n} goalkeeper(s); your shortlist has {m} still to come.",
    gkGapAny: "Every squad needs 2 goalkeepers; your shortlist has {m} still to come.",
    recapTitle: "Your shortlist, after the auction", recapMine: "You signed {n} of the {m} players you shortlisted.",
    recapAll: "You shortlisted {m} players.",
    syncing: "Syncing the clock…",
    // All squads, the richer squad sheet and the sales feed. {n}/{amount} go through digits().
    clubsView: "Clubs", allSquads: "All squads", squadsView: "Clubs or squads", spent: "Spent", placesLeft: "Places left",
    byPosition: "By position", gkStill: "{n} goalkeeper(s) still needed",
    soldSoFar: "Sold so far", noSales: "No player sold yet.", statSold: "{n} sold", statUnsold: "{n} unsold",
    statSpent: "{amount} CR spent", topPrice: "Top price: {player}, {amount} CR to {club}",
    showAllSales: "Show all {n}", showFewerSales: "Show the latest only" },
  bn: { live: "লাইভ", paused: "বিরতি", sold: "বিক্রি", unsold: "আনসোল্ড", noAuction: "এখন কোনো অকশন চলছে না।",
    current: "বর্তমান বিড", leading: "এগিয়ে", noBids: "এখনো কোনো বিড নেই", prev: "গত সিজন", didntPlay: "গত সিজনে খেলেননি",
    clubs: "ক্লাব", money: "বাকি টাকা", maxBid: "সর্বোচ্চ বিড", squad: "স্কোয়াড", gk: "GK", bids: "সাম্প্রতিক বিড",
    next: "পরের প্লেয়ার একটু পরেই", ended: "অকশন শেষ হয়েছে।", switchTo: "English", byAdmin: "অ্যাডমিনের মাধ্যমে",
    title: "সিজন ০৯ অকশন", retry: "আবার চেষ্টা করুন", loadError: "অকশন লোড করা যায়নি।", liveDown: "লাইভ আপডেট বন্ধ আছে — কয়েক সেকেন্ড পরপর রিফ্রেশ হচ্ছে।", refreshFailed: "রিফ্রেশ করা যায়নি — আবার চেষ্টা হচ্ছে।", gkNeeded: "গোলকিপার দরকার (২ জন লাগবে)", gkDone: "গোলকিপার পূর্ণ",
    leads: "এগিয়ে",
    soon: "শিগগিরই শুরু", soonLead: "অ্যাডমিন অকশন শুরু করবেন। শুরু হলে এই পেজ নিজেই লাইভ হয়ে যাবে — রিফ্রেশ করতে হবে না।",
    startsOn: "শুরু {when} (বাংলাদেশ সময়)", howToJoin: "কীভাবে যোগ দেবেন: ম্যানেজার ও দর্শক",
    perPlayer: "সেকেন্ড প্রতি প্লেয়ার", stepLabel: "বিডের ধাপ", kept: "রেখে দেওয়া প্লেয়ার", pool: "প্লেয়ার পুল", all: "সব",
    search: "প্লেয়ার খুঁজুন", noMatch: "কোনো প্লেয়ার মেলেনি।", players: "জন প্লেয়ার", noKept: "এখনো কেউ রেখে দেওয়া হয়নি।", otherCat: "অন্যান্য", category: "ক্যাটাগরি",
    bid: "বিড", notStarted: "শুরু হয়নি", finishedShort: "অকশন শেষ", waiting: "পরের প্লেয়ারের অপেক্ষা",
    timeUp: "সময় শেষ", youLead: "আপনি এগিয়ে", outbidBy: "আপনাকে ছাড়িয়ে গেছে — {club}, {amount} CR",
    gkOnlySlots: "আপনার শেষ জায়গাগুলো গোলকিপারের জন্য", nextValid: "পরের বৈধ বিড {amount} CR",
    aboveMax: "আপনার সর্বোচ্চের বেশি ({amount} CR)", belowNext: "{label} পরের বৈধ বিডের কম ({amount} CR)",
    aboveMaxFor: "{label} আপনার সর্বোচ্চের বেশি ({amount} CR)", bidFailed: "বিডটি হয়নি। আবার চেষ্টা করুন।",
    connection: "বিড করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।", notInAuction: "আপনার ক্লাব এই অকশনে নেই।",
    alreadyLeading: "আপনিই এখন সর্বোচ্চ বিডার।", secShort: "সে", loading: "অকশন লোড হচ্ছে…",
    legend: "বাকি টাকা · এখন সর্বোচ্চ বিড · স্কোয়াড /২৪ · গোলকিপার /২", was: "আগে",
    undoConfirm: "{player}-এর বিক্রি ({club}, {amount} CR) বাতিল করবেন? প্লেয়ার আবার আসবে।",
    undoNewer: "নতুন একটি বিক্রি হয়েছে — বন্ধ করে দেখে নিন, তারপর বাতিল করুন।",
    undoTitle: "শেষ বিক্রি বাতিল করবেন?", undoAction: "বিক্রি বাতিল করুন", undoing: "বাতিল হচ্ছে…", undoDone: "বিক্রি বাতিল হয়েছে। প্লেয়ার আবার আসবে।",
    finishTitle: "অকশন শেষ করবেন?", finishBody: "সবার জন্য বিডিং বন্ধ হবে। স্কোয়াড নিশ্চিত করার আগে পর্যন্ত রিভিউ থেকে আবার খোলা যাবে।",
    finishAction: "অকশন শেষ করুন", finishing: "শেষ হচ্ছে…",
    partnerBar: "সিজন ০৯ অকশন · অফিসিয়াল পার্টনার:", partnerCta: "{name} দিয়ে নিজের টাকার হিসাব রাখুন →",
    partnerLabel: "অফিসিয়াল পার্টনার", partnerLegend: "বাজেটের হিসাব রাখা হয় {name}-এ · অফিসিয়াল পার্টনার",
    partnerSold: "অফিসিয়াল পার্টনার · {name}", newTab: "(নতুন ট্যাবে খুলবে)",
    searchCount: "{total} জনের মধ্যে {shown} জন",
    star: "{name}-কে আমার শর্টলিস্টে রাখুন", shortlist: "আমার শর্টলিস্ট", view: "দেখান", allPlayers: "সব প্লেয়ার",
    shortlistEmpty: "শর্টলিস্টে এখনো কেউ নেই। প্লেয়ারের পাশের ★ চাপলে এখানে যোগ হবে।",
    shortlistDevice: "শুধু এই ডিভাইসে রাখা থাকে।", upNext: "এরপরেই আসবে", comesUpIn: "আর প্রায় {n} জন প্লেয়ারের পর আসবে",
    comesUpIn1: "আর প্রায় ১ জন প্লেয়ারের পর আসবে", onSale: "এখন বিক্রির জন্য উঠেছে", withdrawn: "সরিয়ে নেওয়া হয়েছে", keptBy: "{club} রেখে দিয়েছে",
    onShortlist: "আপনার শর্টলিস্টে", orderLater: "অকশন শুরু হলে এখানে বিক্রির ক্রম দেখা যাবে।",
    nextUp: "এরপর যাঁরা আসছেন", queueEmpty: "কিউতে আর কোনো প্লেয়ার নেই।",
    outcome: "ফলাফল", squadTitle: "{club} স্কোয়াড", openSquad: "{club}-এর স্কোয়াড দেখুন",
    squadHint: "স্কোয়াড দেখতে কোনো ক্লাবে চাপুন।", noSquad: "এখনো কোনো প্লেয়ার নেই।", keptTag: "রেখে দেওয়া",
    notSold: "বিক্রি হননি", showPool: "পুরো পুল দেখুন ({n})", hidePool: "পুল লুকান",
    yourClub: "আপনার ক্লাব", filtersRestored: "ফিল্টার ফিরিয়ে আনা হয়েছে", resetFilters: "রিসেট",
    shortlistAccount: "আপনার অ্যাকাউন্টে রাখা থাকে — সব ডিভাইসে একই।", notSaved: "সেভ হয়নি — আবার চেষ্টা করুন",
    notSavedFor: "{name}: সেভ হয়নি — আবার চেষ্টা করুন",
    nearestStarred: "আপনার শর্টলিস্ট থেকে: {name}, আর প্রায় {n} জন পর", nearestStarred1: "আপনার শর্টলিস্ট থেকে: {name}, আর প্রায় ১ জন পর",
    nearestNext: "আপনার শর্টলিস্ট থেকে: {name} এরপরেই আসবে", starredLive: "আপনার শর্টলিস্টের {name} এখন বিক্রির জন্য উঠেছে",
    toCome: "বাকি আছে", tallyToCome: "{n} জন বাকি", tallySold: "{n} জন বিক্রি", tallyToMe: "{n} জন আপনার ক্লাবে", tallyUnsold: "{n} জন বিক্রি হননি",
    tallyKept: "{n} জন রেখে দেওয়া", stillToBuy: "এখনো কেনা যাবে", gkGapClub: "আপনার ক্লাবের আরও {n} জন গোলকিপার দরকার; শর্টলিস্টে বাকি আছে {m} জন।",
    gkGapAny: "প্রতিটি স্কোয়াডে ২ জন গোলকিপার লাগে; আপনার শর্টলিস্টে বাকি আছে {m} জন।",
    recapTitle: "অকশনের পর আপনার শর্টলিস্ট", recapMine: "শর্টলিস্টের {m} জনের মধ্যে আপনি {n} জনকে কিনেছেন।",
    recapAll: "আপনি {m} জন প্লেয়ারকে শর্টলিস্ট করেছিলেন।",
    syncing: "ঘড়ি মেলানো হচ্ছে…",
    clubsView: "ক্লাব", allSquads: "সব স্কোয়াড", squadsView: "ক্লাব না স্কোয়াড", spent: "খরচ", placesLeft: "বাকি জায়গা",
    byPosition: "পজিশন অনুযায়ী", gkStill: "আরও {n} জন গোলকিপার দরকার",
    soldSoFar: "এখন পর্যন্ত বিক্রি", noSales: "এখনো কোনো প্লেয়ার বিক্রি হয়নি।", statSold: "{n} জন বিক্রি", statUnsold: "{n} জন আনসোল্ড",
    statSpent: "{amount} CR খরচ", topPrice: "সর্বোচ্চ দাম: {player}, {club} কিনেছে {amount} CR-এ",
    showAllSales: "সব {n}টি দেখুন", showFewerSales: "শুধু সাম্প্রতিকগুলো দেখুন" },
} as const;

/** The language and its toggle: the site-wide one (`vfa-s9-lang`), shared with the explainer. */
export const useLiveLang = (): [Lang, () => void] => useLang();

/** Fills {name} placeholders in a dictionary string. */
export const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

/** "Sold to Club for 12.5 CR" / "Club কিনেছে 12.5 CR-এ". */
export const soldLine = (lang: Lang, club: string, cr: string) =>
  lang === "en" ? `Sold to ${club} for ${cr} CR` : `${club} কিনেছে ${cr} CR-এ`;
