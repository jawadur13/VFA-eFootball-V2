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
    next: "Next player in a moment", ended: "The auction has finished.", switchTo: "বাংলা", byAdmin: "by admin" },
  bn: { live: "লাইভ", paused: "বিরতি", sold: "বিক্রি", unsold: "আনসোল্ড", noAuction: "এখন কোনো অকশন চলছে না।",
    current: "বর্তমান বিড", leading: "এগিয়ে", noBids: "এখনো কোনো বিড নেই", prev: "গত সিজন", didntPlay: "গত সিজনে খেলেননি",
    clubs: "ক্লাব", money: "বাকি টাকা", maxBid: "সর্বোচ্চ বিড", squad: "স্কোয়াড", gk: "GK", bids: "সাম্প্রতিক বিড",
    next: "পরের প্লেয়ার একটু পরেই", ended: "অকশন শেষ হয়েছে।", switchTo: "English", byAdmin: "অ্যাডমিনের মাধ্যমে" },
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
  const toggle = () => setLang((l) => {
    const next = l === "en" ? "bn" : "en";
    try { localStorage.setItem(KEY, next); } catch { /* storage off */ }
    return next;
  });
  return [lang, toggle];
}
