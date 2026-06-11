export type ShowDTO = {
  id: number;
  name: string;
  status: string;
  premiered: string | null;
  rating: { average: number | null };
  image: { medium: string; original: string } | null;
  genres: string[];
  summary: string | null;
};

export type Show = {
  id: number;
  title: string;
  status: "Running" | "Ended" | "Unknown";
  year: number | null;
  rating: number;
  image: string;
  genres: string[];
  summary: string;
};
