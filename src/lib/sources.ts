export type SourceType = "group" | "search";

export interface PipelineSource {
  index: number;
  type: SourceType;
  name: string;
  url: string;
}

export const PIPELINE_SOURCES: PipelineSource[] = [
  { index: 0, type: "group", name: "BTK Residence Family", url: "https://www.facebook.com/groups/902986880671054/" },
  { index: 1, type: "group", name: "Bahria Town Karachi By SAK", url: "https://www.facebook.com/groups/BTKHI/" },
  { index: 2, type: "group", name: "Bahria Town Locals Karachi", url: "https://www.facebook.com/groups/bahriatownlocalskarachi" },
  {
    index: 3,
    type: "search",
    name: 'Search: "Bahria Town Management"',
    url: "https://www.facebook.com/search/top?q=Bahria%20Town%20Management&filters=eyJyZWNlbnRfcG9zdHM6MCI6IntcIm5hbWVcIjpcInJlY2VudF9wb3N0c1wiLFwiYXJnc1wiOlwiXCJ9In0%3D",
  },
  {
    index: 4,
    type: "search",
    name: 'Search: "Request to bahria Management"',
    url: "https://www.facebook.com/search/top/?q=Request%20to%20bahria%20Management",
  },
  {
    index: 5,
    type: "search",
    name: 'Search: "Bharia management se guzarish"',
    url: "https://www.facebook.com/search/top/?q=Bharia%20management%20se%20guzarish",
  },
  {
    index: 6,
    type: "search",
    name: 'Search: "bahria town karachi scam"',
    url: "https://www.facebook.com/search/top?q=bahria%20town%20karachi%20scam&filters=eyJyZWNlbnRfcG9zdHM6MCI6IntcIm5hbWVcIjpcInJlY2VudF9wb3N0c1wiLFwiYXJnc1wiOlwiXCJ9In0%3D",
  },
  {
    index: 7,
    type: "search",
    name: 'Search: "Bahria Town BTK Worst management"',
    url: "https://www.facebook.com/search/top?q=Bahria%20Town%20BTK%20Worst%20management&filters=eyJyZWNlbnRfcG9zdHM6MCI6IntcIm5hbWVcIjpcInJlY2VudF9wb3N0c1wiLFwiYXJnc1wiOlwiXCJ9In0%3D",
  },
  {
    index: 8,
    type: "search",
    name: 'Search: "bahria Town BTK Scam Fraud Worse My Plot"',
    url: "https://www.facebook.com/search/top?q=bahria%20Town%20BTK%20Scam%20Fraud%20Worse%20My%20Plot",
  },
];
