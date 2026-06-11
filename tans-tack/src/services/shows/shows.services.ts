import { http } from "../../settings/axiosConfig";
import type { Show, ShowDTO } from "../../types/shows.types";
import { toShow } from "./interceptor.shows";

export const showsService = {
  async getAll(page = 0): Promise<Show[]> {
    const { data } = await http.get<ShowDTO[]>(`/shows?page=${page}`);
    return data.map(toShow);
  },

  async search(query: string): Promise<Show[]> {
    const { data } = await http.get<Array<{ show: ShowDTO }>>(
      `/search/shows?q=${encodeURIComponent(query)}`,
    );
    return data.map((item) => toShow(item.show));
  },

  async getById(id: number): Promise<Show> {
    const { data } = await http.get<ShowDTO>(`/shows/${id}`);
    return toShow(data);
  },
};
