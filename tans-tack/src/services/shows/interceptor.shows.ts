import type { Show, ShowDTO } from "../../types/shows.types";

export function toShow(dto: ShowDTO): Show {
  return {
    id: dto.id,
    title: dto.name,
    status: (["Running", "Ended"].includes(dto.status)
      ? dto.status
      : "Unknown") as Show["status"],
    year: dto.premiered ? new Date(dto.premiered).getFullYear() : null,
    rating: dto.rating.average ?? 0,
    image:
      dto.image?.medium ??
      `https://placehold.co/210x295?text=${encodeURIComponent(dto.name)}`,
    genres: dto.genres,
    summary: dto.summary?.replace(/<[^>]*>/g, "") ?? "Sin descripción",
  };
}
