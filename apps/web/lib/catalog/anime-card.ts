export interface AnimeCard {
  id: number;
  slug: string;
  title: string;
  coverUrl: string | null;
  episodes: number | null;
  seasonYear: number | null;
}