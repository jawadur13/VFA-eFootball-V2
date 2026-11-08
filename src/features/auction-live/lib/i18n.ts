"use client";
import { useEffect, useState } from "react";

export type Lang = "en" | "bn";
const KEY = "vfa-s9-lang"; // the explainer's key, so the choice carries across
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
    undoTitle: "Undo last sale?", undoAction: "Undo sale", undoing: "Undoing…", undoDone: "Sale undone. The player comes up again.",
    finishTitle: "Finish the auction?", finishBody: "Bidding stops for everyone. Until the squads are confirmed, you can reopen it from the review.",
    finishAction: "Finish auction", finishing: "Finishing…" },
  bn: { live: "লাইভ", paused: "বিরতি", sold: "বিক্রি", unsold: "আনসোল্ড", noAuction: "এখন কোনো অকশন চলছে না।",
    current: "বর্তমান বিড", leading: "এগিয়ে", noBids: "এখনো কোনো বিড নেই", prev: "গত সিজন", didntPlay: "গত সিজনে খেলেননি",
    clubs: "ক্লাব", money: "বাকি টাকা", maxBid: "সর্বোচ্চ বিড", squad: "স্কোয়াড", gk: "GK", bids: "সাম্প্রতিক বিড",
    next: "পরের প্লেয়ার একটু পরেই", ended: "অকশন শেষ হয়েছে।", switchTo: "English", byAdmin: "অ্যাডমিনের মাধ্যমে",
    title: "সিজন ০৯ অকশন", retry: "আবার চেষ্টা করুন", loadError: "অকশন লোড করা যায়নি।", liveDown: "লাইভ আপডেট বন্ধ আছে — কয়েক সেকেন্ড পরপর রিফ্রেশ হচ্ছে।", refreshFailed: "রিফ্রেশ করা যায়নি — আবার চেষ্টা হচ্ছে।", gkNeeded: "গোলকিপার দরকার (২ জন লাগবে)", gkDone: "গোলকিপার পূর্ণ",
    leads: "এগিয়ে",
    soon: "শিগগিরই শুরু", soonLead: "অ্যাডমিন অকশন শুরু করবেন। শুরু হলে এই পেজ নিজেই লাইভ হয়ে যাবে — রিফ্রেশ করতে হবে না।",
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
    undoTitle: "শেষ বিক্রি বাতিল করবেন?", undoAction: "বিক্রি বাতিল করুন", undoing: "বাতিল হচ্ছে…", undoDone: "বিক্রি বাতিল হয়েছে। প্লেয়ার আবার আসবে।",
    finishTitle: "অকশন শেষ করবেন?", finishBody: "সবার জন্য বিডিং বন্ধ হবে। স্কোয়াড নিশ্চিত করার আগে পর্যন্ত রিভিউ থেকে আবার খোলা যাবে।",
    finishAction: "অকশন শেষ করুন", finishing: "শেষ হচ্ছে…" },
} as const;

export function useLiveLang(): [Lang, () => void] {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    // Read after hydration (never during render); deferred so it is a callback, not a sync setState.
    const t = setTimeout(() => {
      try { if (localStorage.getItem(KEY) === "bn") setLang("bn"); } catch { /* storage off */ }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const toggle = () => {
    const next: Lang = lang === "en" ? "bn" : "en";
    setLang(next);
    try { localStorage.setItem(KEY, next); } catch { /* storage off */ }
  };
  return [lang, toggle];
}

/** Fills {name} placeholders in a dictionary string. */
export const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");

/** "Sold to Club for 12.5 CR" / "Club কিনেছে 12.5 CR-এ". */
export const soldLine = (lang: Lang, club: string, cr: string) =>
  lang === "en" ? `Sold to ${club} for ${cr} CR` : `${club} কিনেছে ${cr} CR-এ`;
