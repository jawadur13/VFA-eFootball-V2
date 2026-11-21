"use client";

import Link from "next/link";
import { ArrowRight, Eye, Gavel, PlayCircle, Video } from "lucide-react";
import { useLang } from "@/lib/use-lang";
import { AUCTION_GUIDE_VIDEO, AUCTION_HREF, AUCTION_LIVE_HREF } from "./promo";
import { startText, startsIn, youtubeId } from "./lib/start";
import { useNow } from "./hooks/use-now";

type Step = { title: string; body: string; link?: { href: string; label: string } };

const COPY = {
  en: {
    title: "How to join the Season 09 auction",
    when: "Starts {when}, Bangladesh time.",
    videoTitle: "Demo video",
    videoSoon: "The demo video is on its way. Until then, the steps below are all you need.",
    managers: "For managers: bid for your club",
    visitors: "For everyone else: watch it live",
    tipsTitle: "On the night",
    toggle: "বাংলায় পড়ুন",
    managerSteps: [
      {
        title: "Log in before 9 PM",
        body: "Open vfa-efootball.pro.bd and tap Login (top right on the website; More → Login in the app). Use your manager email and password. Trouble logging in? Message the VFA admins before the day, not during the auction.",
        link: { href: "/login", label: "Go to login" },
      },
      {
        title: "Open your auction page",
        body: "After logging in you land on your Dashboard. Tap the gold Auction banner at the top, or Auction in the dashboard menu. In the app, More → Auction also takes you there.",
        link: { href: "/dashboard/auction", label: "Open my auction page" },
      },
      {
        title: "Before the start: get ready",
        body: "The page shows your budget, the players you kept and the whole player pool. Star the players you want so you can find them fast. Leave the page open: it goes live by itself when the admin starts — no refresh needed.",
      },
      {
        title: "Bid",
        body: "When a player comes up, the bid button shows the next amount. Tap it to bid. A bid with more than half the time left resets the timer to full; a bid in the last half resets it to half; the fifth such late bid in a row resets it to full. The highest bid when the timer reaches zero wins.",
      },
      {
        title: "Watch your money and squad",
        body: "Your page shows the money left, the most you can bid and how many places are left. The app stops a bid you cannot afford, so you never break the budget rules.",
        link: { href: AUCTION_HREF, label: "Read the budget rules" },
      },
    ] as Step[],
    visitorSteps: [
      {
        title: "Open the live auction",
        body: "On vfa-efootball.pro.bd, tap the S09 Auction strip under the top menu (or Menu → S09 Auction). In the app, use the Auction tab at the bottom. No login needed.",
        link: { href: AUCTION_LIVE_HREF, label: "Open the live auction" },
      },
      {
        title: "Follow every bid",
        body: "See the player on sale, the countdown and every bid as it happens, each club's money left, all squads side by side, and everything sold so far.",
      },
    ] as Step[],
    tips: [
      "Use a steady internet connection and keep your phone charged.",
      "Keep the auction page open on one device. If the connection drops it reconnects and catches up by itself.",
      "Every screen counts down from the server's clock, so everyone sees the same time.",
      "Install the app (Add to Home screen) for a full-screen view.",
    ],
  },
  bn: {
    title: "সিজন ০৯ অকশনে কীভাবে যোগ দেবেন",
    when: "শুরু {when}, বাংলাদেশ সময়।",
    videoTitle: "ডেমো ভিডিও",
    videoSoon: "ডেমো ভিডিও শিগগিরই আসছে। ততক্ষণ নিচের ধাপগুলোই যথেষ্ট।",
    managers: "ম্যানেজারদের জন্য: আপনার ক্লাবের হয়ে বিড করুন",
    visitors: "বাকি সবার জন্য: লাইভ দেখুন",
    tipsTitle: "অকশনের রাতে",
    toggle: "Read in English",
    managerSteps: [
      {
        title: "রাত ৯টার আগেই লগইন করুন",
        body: "vfa-efootball.pro.bd খুলে Login চাপুন (ওয়েবসাইটে উপরে ডানে; অ্যাপে More → Login)। আপনার ম্যানেজার ইমেইল ও পাসওয়ার্ড দিন। লগইনে সমস্যা হলে অকশনের আগের দিনই VFA অ্যাডমিনদের জানান, অকশনের সময় নয়।",
        link: { href: "/login", label: "লগইনে যান" },
      },
      {
        title: "আপনার অকশন পেজ খুলুন",
        body: "লগইনের পর আপনি ড্যাশবোর্ডে যাবেন। উপরের সোনালি Auction ব্যানারে চাপুন, অথবা ড্যাশবোর্ড মেনুতে Auction। অ্যাপে More → Auction দিয়েও যাওয়া যায়।",
        link: { href: "/dashboard/auction", label: "আমার অকশন পেজ খুলুন" },
      },
      {
        title: "শুরুর আগে: তৈরি থাকুন",
        body: "পেজে আপনার বাজেট, রিটেইন করা খেলোয়াড় আর পুরো প্লেয়ার পুল দেখা যাবে। যাদের চান তাদের স্টার দিয়ে রাখুন, তাহলে দ্রুত খুঁজে পাবেন। পেজটি খোলা রাখুন: অ্যাডমিন শুরু করলে নিজেই লাইভ হবে — রিফ্রেশ লাগবে না।",
      },
      {
        title: "বিড করুন",
        body: "কোনো খেলোয়াড় উঠলে বিড বাটনে পরের অঙ্কটা দেখাবে। চাপলেই বিড। অর্ধেকের বেশি সময় বাকি থাকতে বিড করলে টাইমার পুরো সময়ে ফেরে; শেষ অর্ধেকে বিড করলে অর্ধেকে ফেরে; পরপর পঞ্চম এমন দেরির বিডে আবার পুরো সময়ে ফেরে। টাইমার শূন্য হলে সবচেয়ে বড় বিড জেতে।",
      },
      {
        title: "টাকা আর স্কোয়াডে চোখ রাখুন",
        body: "পেজে আপনার বাকি টাকা, সর্বোচ্চ কত বিড করতে পারবেন আর কত জায়গা বাকি তা দেখায়। যে বিডের সামর্থ্য নেই, অ্যাপ সেটা আটকে দেয় — তাই বাজেটের নিয়ম ভাঙে না।",
        link: { href: AUCTION_HREF, label: "বাজেটের নিয়ম পড়ুন" },
      },
    ] as Step[],
    visitorSteps: [
      {
        title: "লাইভ অকশন খুলুন",
        body: "vfa-efootball.pro.bd-তে উপরের মেনুর নিচে S09 Auction স্ট্রিপে চাপুন (অথবা Menu → S09 Auction)। অ্যাপে নিচের Auction ট্যাব। লগইন লাগবে না।",
        link: { href: AUCTION_LIVE_HREF, label: "লাইভ অকশন খুলুন" },
      },
      {
        title: "প্রতিটি বিড দেখুন",
        body: "কোন খেলোয়াড় বিক্রি হচ্ছে, কাউন্টডাউন, প্রতিটি বিড, প্রতিটি ক্লাবের বাকি টাকা, সব স্কোয়াড পাশাপাশি, আর এ পর্যন্ত যা বিক্রি হলো — সব লাইভ।",
      },
    ] as Step[],
    tips: [
      "ভালো ইন্টারনেট ব্যবহার করুন, ফোনে চার্জ রাখুন।",
      "অকশন পেজ একটা ডিভাইসেই খোলা রাখুন। কানেকশন গেলে নিজেই আবার যুক্ত হয়ে সব মিলিয়ে নেয়।",
      "সব স্ক্রিনে সার্ভারের ঘড়ি ধরে সময় গোনা হয়, তাই সবাই একই সময় দেখেন।",
      "পুরো স্ক্রিনে দেখতে অ্যাপটি ইনস্টল করুন (Add to Home screen)।",
    ],
  },
} as const;

/** The demo video from AUCTION_GUIDE_VIDEO, or a "coming soon" card. */
function GuideVideo({ title, soon }: { title: string; soon: string }) {
  const video = AUCTION_GUIDE_VIDEO;
  const id = video?.kind === "youtube" ? youtubeId(video.url) : null;
  if (video?.kind === "file") {
    return (
      <video controls playsInline preload="metadata" className="aspect-video w-full rounded-card bg-black" aria-label={title}>
        <source src={video.src} type="video/mp4" />
      </video>
    );
  }
  if (id) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-card bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?rel=0`}
          title={title}
          className="size-full"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    );
  }
  return (
    <div className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-card bg-bg-elev p-6 text-center shadow-e1">
      <Video className="size-10 text-fg-subtle" aria-hidden="true" />
      <p className="max-w-md text-body text-fg-muted">{soon}</p>
    </div>
  );
}

function Steps({ steps, icon: Icon, heading, id }: { steps: Step[]; icon: typeof Gavel; heading: string; id: string }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="flex items-center gap-2 text-title font-display text-fg">
        <Icon className="size-6 text-gold" aria-hidden="true" /> {heading}
      </h2>
      <ol className="flex flex-col gap-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4 rounded-card bg-bg-elev p-4 shadow-e1">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold/15 text-body font-semibold text-gold tabular-nums">
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="text-subtitle font-display text-fg">{s.title}</h3>
              <p className="text-body text-fg-muted">{s.body}</p>
              {s.link ? (
                <Link
                  href={s.link.href}
                  className="inline-flex min-h-11 w-fit items-center gap-1 rounded-md text-body font-medium text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {s.link.label} <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * /auction/guide: how managers get to their bidding page and how visitors
 * watch, in English and Bangla (the site's language switch, plus a button
 * here), with the demo video on top once AUCTION_GUIDE_VIDEO is set.
 */
export function AuctionGuide() {
  const [lang, toggle] = useLang();
  const now = useNow();
  const t = COPY[lang];
  const countdown = now === null ? null : startsIn(now, lang);
  return (
    <div lang={lang === "bn" ? "bn" : undefined} className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-display font-display text-fg">{t.title}</h1>
          <button
            type="button"
            onClick={toggle}
            lang={lang === "bn" ? "en" : "bn"}
            className="min-h-11 rounded-full border border-border px-4 text-body text-fg hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t.toggle}
          </button>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body text-fg-muted">
          {t.when.replace("{when}", startText(lang))}
          {countdown ? (
            <span className="rounded-full bg-gold/15 px-2 py-0.5 text-small font-semibold text-gold tabular-nums">{countdown}</span>
          ) : null}
        </p>
      </header>

      <section aria-label={t.videoTitle} className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-subtitle font-display text-fg">
          <PlayCircle className="size-5 text-gold" aria-hidden="true" /> {t.videoTitle}
        </h2>
        <GuideVideo title={t.videoTitle} soon={t.videoSoon} />
      </section>

      <Steps id="guide-managers" heading={t.managers} icon={Gavel} steps={t.managerSteps} />
      <Steps id="guide-visitors" heading={t.visitors} icon={Eye} steps={t.visitorSteps} />

      <section aria-labelledby="guide-tips" className="flex flex-col gap-2 rounded-card bg-bg-elev p-4 shadow-e1">
        <h2 id="guide-tips" className="text-subtitle font-display text-fg">{t.tipsTitle}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-fg-muted">
          {t.tips.map((tip) => <li key={tip}>{tip}</li>)}
        </ul>
      </section>
    </div>
  );
}
