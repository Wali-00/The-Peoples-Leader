import type { MissionProgress } from "../missionStore";

/** What can be built with the money of the first year in mission ত: only one of them. */
export const WORKS = ["bridge", "road"] as const;
export type Work = (typeof WORKS)[number];

/** One of the two as it stands on the screen when Shanto has to choose. */
export interface Offer {
  work: Work;
  name: string;
  /** In lakh taka. */
  price: number;
  /** Who gets something from it, and who has to wait. */
  helps: string;
  waits: string;
  /** What he has said about it before; null = nothing. */
  word: string | null;
}

/** The money of the year, in lakh taka. */
export const FUND = 12;

/** So many good pushes bring the van of Rahim out of the mud. */
export const PUSHES = 4;

/** Both of them, with the promises that he has given. */
export function offersFor({ promise, campaign }: MissionProgress): Offer[] {
  const ghat = campaign?.pledges.ghat;
  return [
    {
      work: "bridge",
      name: "নদীর উপর শক্ত সেতু",
      price: 12,
      helps: "স্কুলের বাচ্চা আর রাতের রোগী নিরাপদে পার হবে",
      waits: "কৃষকের ধান আরও এক বছর কাদায় আটকাবে",
      word: ghat === "honest" || ghat === "big" ? "ভোটের আগে ঘাট পাড়াকে সেতুর কথা দিয়েছিলে" : null,
    },
    {
      work: "road",
      name: "উত্তর পাড়ার পাকা রাস্তা",
      price: 12,
      helps: "সব কৃষকের ধান সময়মতো বাজারে যাবে",
      waits: "বাচ্চারা আরও এক বছর সাঁকো দিয়ে পার হবে",
      word: promise === "road" ? "প্রথম সভায় তুমি রাস্তার কথা দিয়েছিলে" : null,
    },
  ];
}
