import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { showsService } from "../services/shows/shows.services";

export function useShows(page: number) {
  return useQuery({
    queryKey: ["shows", page],
    queryFn: () => showsService.getAll(page),
    placeholderData: keepPreviousData, // muestra datos anteriores mientras carga la nueva página
  });
}
