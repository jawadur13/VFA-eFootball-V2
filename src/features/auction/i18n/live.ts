/*
  "Auction day": how the live auction runs in the VFA app.

  Kept apart from en.ts / bn.ts on purpose — those are byte-identical copies of
  the standalone explainer, and adding to them would break that. Same shape in
  both languages; Bangla carries Bangla digits already written in.
*/
export type LiveGroup = { title: string; points: string[] };
export type LiveDict = {
  nav: string;
  kicker: string;
  title: string;
  lead: string;
  groups: LiveGroup[];
  timerExample: { title: string; steps: string[] };
};

export const liveEn: LiveDict = {
  nav: "Auction day",
  kicker: "In the VFA app",
  title: "How the live auction works",
  lead: "On auction day everything happens in the app: managers bid from their phones, everyone else watches live, and the app keeps every club inside the rules.",
  groups: [
    {
      title: "Before the auction",
      points: [
        "Every club starts with 100 CR.",
        "A club can keep up to 2 players, chosen by its manager and set by the admin. The 1st costs 6 CR and the 2nd 12 CR, so clubs start the auction with 100, 94 or 82 CR.",
        "Every squad must finish with at least 24 players, kept players included, and at least 2 goalkeepers. There is no maximum.",
        "Each manager logs in with their own account. Only managers can bid, and only for their own club.",
      ],
    },
    {
      title: "On auction day",
      points: [
        "The admin starts the auction. Players come up one at a time, in a fixed order.",
        "Everyone sees the same screen: the player's name, photo, position and last season's club, the current bid, the club leading, and a countdown.",
        "Anyone can watch live on the website, no login needed.",
      ],
    },
    {
      title: "How to bid",
      points: [
        "The main Bid button raises the price by 0.2 CR. The admin can change that step.",
        "Three quick buttons, +1, +2 and +5, raise it faster.",
        "The opening bid is 1 CR. Every button shows exactly what it will bid before you tap.",
        "A club can't bid against itself, and a greyed-out button says why.",
      ],
    },
    {
      title: "The timer",
      points: [
        "Each player has a countdown. The admin sets how long it is.",
        "A bid with more than half the countdown left sends it back to the full time.",
        "A bid in the second half sends it back to half, so nobody wins by sniping in the last second. After 5 such late bids in a row, it goes back to the full time instead.",
        "When time runs out, the highest bid wins and the player joins that club straight away.",
        "If nobody bids, the player is unsold. The admin can bring unsold players back at any point, or at the end.",
      ],
    },
    {
      title: "Budget rules — the app enforces them",
      points: [
        "1 CR is always held back for every place your squad still needs to reach 24, so you can always complete it.",
        "Your maximum bid is the money above that reserve, plus 1 CR. With nobody kept, your first maximum bid is 77 CR; with one kept, 72; with two, 61.",
        "After every win the app recalculates your money and your new maximum bid instantly. You can't overspend.",
        "Goalkeepers: if your remaining places are only enough for the goalkeepers you still need, those places are goalkeeper-only, and you can bid only on goalkeepers.",
        "From 24 players on, nothing is held back: everything left can go on extra players.",
      ],
    },
    {
      title: "The admin's controls",
      points: [
        "Pause stops the clock for everyone; Resume carries on.",
        "While paused, the admin can bring up any player out of order. Afterwards the auction continues in the fixed order.",
        "If a sale goes wrong, the admin can undo the last sale only. The money and the place go back to the club, and the player comes up again.",
      ],
    },
    {
      title: "After the auction",
      points: [
        "The admin finishes the auction and reviews every squad: size, goalkeepers, money left.",
        "Only when the admin confirms do the squads become the official Season 09 squads.",
      ],
    },
  ],
  timerExample: {
    title: "The timer, with a 20-second countdown",
    steps: [
      "The player comes up: 20 seconds.",
      "A bid with 14 seconds left: back to 20, as more than half remained.",
      "A bid with 7 seconds left: back to 10.",
      "Four more bids, each with 10 seconds or less left: back to 10 each time.",
      "That was the 5th late bid in a row: back to 20, and the count starts again.",
      "No more bids: at 0 the highest bid wins.",
    ],
  },
};

export const liveBn: LiveDict = {
  nav: "অকশনের দিন",
  kicker: "VFA অ্যাপে",
  title: "লাইভ অকশন কীভাবে চলবে",
  lead: "অকশনের দিন সবকিছু হবে অ্যাপে: ম্যানেজাররা ফোন থেকে বিড করবেন, বাকিরা লাইভ দেখবেন, আর অ্যাপ নিজেই প্রতিটি ক্লাবকে নিয়মের মধ্যে রাখবে।",
  groups: [
    {
      title: "অকশনের আগে",
      points: [
        "প্রতিটি ক্লাব ১০০ CR নিয়ে শুরু করবে।",
        "একটি ক্লাব সর্বোচ্চ ২ জন প্লেয়ার রেখে দিতে পারবে। ম্যানেজার বেছে দেবেন, অ্যাডমিন সেট করবেন। প্রথমজনের দাম ৬ CR, দ্বিতীয়জনের ১২ CR, তাই ক্লাবগুলো ১০০, ৯৪ বা ৮২ CR নিয়ে অকশনে নামবে।",
        "প্রতিটি স্কোয়াডে শেষে কমপক্ষে ২৪ জন প্লেয়ার (রেখে দেওয়া প্লেয়ারসহ) আর অন্তত ২ জন গোলকিপার থাকতে হবে। সর্বোচ্চ কোনো সীমা নেই।",
        "প্রত্যেক ম্যানেজার নিজের অ্যাকাউন্টে লগইন করবেন। শুধু ম্যানেজাররাই বিড করতে পারবেন, আর শুধু নিজের ক্লাবের জন্য।",
      ],
    },
    {
      title: "অকশনের দিন",
      points: [
        "অ্যাডমিন অকশন শুরু করবেন। প্লেয়াররা একটা নির্দিষ্ট ক্রমে, একে একে আসবে।",
        "সবাই একই স্ক্রিন দেখবেন: প্লেয়ারের নাম, ছবি, পজিশন, গত সিজনের ক্লাব, বর্তমান বিড, কোন ক্লাব এগিয়ে, আর কাউন্টডাউন।",
        "যে কেউ লগইন ছাড়াই ওয়েবসাইটে লাইভ দেখতে পারবেন।",
      ],
    },
    {
      title: "কীভাবে বিড করবেন",
      points: [
        "মূল Bid বাটনে চাপলে দাম ০.২ CR বাড়বে। এই ধাপ অ্যাডমিন বদলাতে পারবেন।",
        "দ্রুত বাড়ানোর জন্য তিনটি বাটন আছে: +১, +২ ও +৫।",
        "প্রথম বিড ১ CR থেকে শুরু। প্রতিটি বাটনে চাপার আগেই দেখা যাবে ঠিক কত বিড হবে।",
        "নিজের বিডের ওপর নিজে বিড করা যাবে না। কোনো বাটন বন্ধ থাকলে কেন বন্ধ, সেটা লেখা থাকবে।",
      ],
    },
    {
      title: "টাইমার",
      points: [
        "প্রতিটি প্লেয়ারের জন্য কাউন্টডাউন চলবে। কতক্ষণ, তা অ্যাডমিন ঠিক করবেন।",
        "কাউন্টডাউনের অর্ধেকের বেশি সময় বাকি থাকতে বিড হলে সময় আবার পুরো হয়ে যাবে।",
        "শেষ অর্ধেকে বিড হলে সময় আবার অর্ধেকে ফিরে যাবে, তাই শেষ সেকেন্ডে ছিনিয়ে নেওয়ার সুযোগ নেই। এভাবে পরপর ৫টি বিড হলে সময় আবার পুরো হয়ে যাবে।",
        "সময় শেষ হলে সর্বোচ্চ বিড জিতবে, আর প্লেয়ার সঙ্গে সঙ্গে সেই ক্লাবে যোগ দেবে।",
        "কেউ বিড না করলে প্লেয়ার আনসোল্ড। অ্যাডমিন যেকোনো সময়, বা শেষে, আনসোল্ড প্লেয়ারদের আবার আনতে পারবেন।",
      ],
    },
    {
      title: "বাজেটের নিয়ম — অ্যাপ নিজেই মেনে চলবে",
      points: [
        "২৪ জন পূরণ করতে যতগুলো জায়গা বাকি, প্রতিটির জন্য ১ CR সবসময় আলাদা রাখা থাকবে, যাতে স্কোয়াড পূরণের টাকা সবসময় থাকে।",
        "আপনার সর্বোচ্চ বিড = সেই রিজার্ভের বাইরে থাকা টাকা + ১ CR। কাউকে না রাখলে প্রথম সর্বোচ্চ বিড ৭৭ CR, একজন রাখলে ৭২, দুজন রাখলে ৬১।",
        "প্রতিটি জয়ের পর অ্যাপ সঙ্গে সঙ্গে বাকি টাকা আর নতুন সর্বোচ্চ বিড হিসাব করে দেখাবে। বাজেটের বেশি খরচ করা সম্ভব নয়।",
        "গোলকিপার: বাকি জায়গা যদি শুধু প্রয়োজনীয় গোলকিপার পূরণের মতো থাকে, সেই জায়গাগুলো শুধু গোলকিপারের জন্য, আর তখন শুধু গোলকিপারের জন্যই বিড করা যাবে।",
        "২৪ জন হয়ে গেলে আর কিছু আলাদা রাখা হবে না: বাকি সব টাকা বাড়তি প্লেয়ারের জন্য খরচ করা যাবে।",
      ],
    },
    {
      title: "অ্যাডমিনের নিয়ন্ত্রণ",
      points: [
        "Pause দিলে সবার জন্য ঘড়ি থেমে যাবে, Resume দিলে আবার চলবে।",
        "Pause অবস্থায় অ্যাডমিন ক্রমের বাইরে যেকোনো প্লেয়ার আনতে পারবেন। এরপর অকশন আবার নির্দিষ্ট ক্রমে চলবে।",
        "কোনো বিক্রিতে ভুল হলে অ্যাডমিন শুধু সর্বশেষ বিক্রিটি বাতিল করতে পারবেন। টাকা আর জায়গা ক্লাবে ফিরে যাবে, আর প্লেয়ার আবার আসবে।",
      ],
    },
    {
      title: "অকশনের পর",
      points: [
        "অ্যাডমিন অকশন শেষ করে প্রতিটি স্কোয়াড রিভিউ করবেন: সংখ্যা, গোলকিপার, বাকি টাকা।",
        "অ্যাডমিন কনফার্ম করার পরই স্কোয়াডগুলো সিজন ০৯-এর অফিশিয়াল স্কোয়াড হবে।",
      ],
    },
  ],
  timerExample: {
    title: "২০ সেকেন্ডের টাইমারে উদাহরণ",
    steps: [
      "প্লেয়ার এলো: ২০ সেকেন্ড।",
      "১৪ সেকেন্ড বাকি থাকতে বিড: আবার ২০ সেকেন্ড, কারণ অর্ধেকের বেশি সময় বাকি ছিল।",
      "৭ সেকেন্ড বাকি থাকতে বিড: আবার ১০ সেকেন্ড।",
      "আরও ৪টি বিড, প্রতিটি ১০ সেকেন্ড বা কম বাকি থাকতে: প্রতিবার আবার ১০ সেকেন্ড।",
      "এটি পরপর ৫ম শেষ-অর্ধেকের বিড: আবার ২০ সেকেন্ড, আর গোনা নতুন করে শুরু।",
      "আর কোনো বিড নেই: ০ হলে সর্বোচ্চ বিড জিতবে।",
    ],
  },
};
