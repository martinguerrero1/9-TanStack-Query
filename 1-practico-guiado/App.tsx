// Live coding — Clase 09: TanStack Query
// ─────────────────────────────────────────────────────────────────────────────
// Muestra el ANTES (hook manual de Clase 05) y el DESPUÉS (useQuery)
// con la misma funcionalidad, para que los alumnos vean la diferencia.
//
// API: TVMaze (sin auth) — https://api.tvmaze.com
// Servicio: showsService (de Clase 08)
//
// Lo que se practica:
//   1. QueryClient + QueryClientProvider
//   2. useQuery básico
//   3. queryKey con parámetros dinámicos
//   4. enabled (query condicional para búsqueda)
//   5. isLoading vs isFetching
//   6. useMutation + invalidateQueries (watchlist ficticia)
//   7. prefetchQuery en hover de tarjeta
//   8. ReactQueryDevtools
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import axios from "axios";

// ─── Configuración de Axios (de Clase 08) ─────────────────────────────────────

const http = axios.create({
  baseURL: "https://api.tvmaze.com",
  timeout: 10_000,
});

// ─── Tipos ────────────────────────────────────────────────────────────────────

type ShowDTO = {
  id: number;
  name: string;
  status: string;
  premiered: string | null;
  rating: { average: number | null };
  image: { medium: string; original: string } | null;
  genres: string[];
  summary: string | null;
};

type Show = {
  id: number;
  title: string;
  status: "Running" | "Ended" | "Unknown";
  year: number | null;
  rating: number;
  image: string;
  genres: string[];
  summary: string;
};

// ─── Mapper ───────────────────────────────────────────────────────────────────

function toShow(dto: ShowDTO): Show {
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

// ─── Servicio (de Clase 08) ────────────────────────────────────────────────────

const showsService = {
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

// ─── QueryClient ──────────────────────────────────────────────────────────────

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutos
      gcTime: 1000 * 60 * 10, // 10 minutos
      retry: 2,
    },
  },
});

// ─── Hooks con TanStack Query ─────────────────────────────────────────────────

// ANTES (Clase 05 — manual):
// function useShows(page: number) {
//   const [shows, setShows] = useState<Show[]>([])
//   const [status, setStatus] = useState<'idle' | 'pending' | 'fulfilled' | 'rejected'>('idle')
//   const [error, setError] = useState<string | null>(null)
//   useEffect(() => { ... }, [page])
//   return { shows, status, error }
// }

// DESPUÉS (TanStack Query):
function useShows(page: number) {
  return useQuery({
    queryKey: ["shows", page],
    queryFn: () => showsService.getAll(page),
    placeholderData: keepPreviousData, // muestra datos anteriores mientras carga la nueva página
  });
}

function useShowSearch(query: string) {
  return useQuery({
    queryKey: ["shows", "search", query],
    queryFn: () => showsService.search(query),
    enabled: query.trim().length >= 2, // solo busca con 2+ chars, sin hacer nada mientras escribe
    staleTime: 1000 * 30, // resultados de búsqueda: 30 segundos
  });
}

// useMutation para la watchlist ficticia (demuestra invalidación de caché)
function useToggleWatchlist() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (showId: number) => {
      // Simulamos una API de watchlist ficticia
      await new Promise((r) => setTimeout(r, 500));
      return showId;
    },
    onSuccess: () => {
      // Invalida la query de watchlist para que se recargue
      qc.invalidateQueries({ queryKey: ["watchlist"] });
    },
  });
}

// ─── Componentes ──────────────────────────────────────────────────────────────

function ShowCard({ show }: { show: Show }) {
  const qc = useQueryClient();
  const { mutate: toggleWatchlist, isPending } = useToggleWatchlist();

  // Prefetch del detalle al hacer hover → cuando el usuario hace click, ya está en caché
  const handleMouseEnter = () => {
    qc.prefetchQuery({
      queryKey: ["show", show.id],
      queryFn: () => showsService.getById(show.id),
    });
  };

  return (
    <article
      className="bg-gray-800 rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-violet-500 transition-all"
      onMouseEnter={handleMouseEnter}
    >
      <img
        src={show.image}
        alt={show.title}
        className="w-full h-48 object-cover"
      />
      <div className="p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-sm leading-tight">{show.title}</h3>
          <span
            className={`text-xs px-1.5 py-0.5 rounded shrink-0 ${
              show.status === "Running"
                ? "bg-green-900 text-green-300"
                : show.status === "Ended"
                  ? "bg-gray-700 text-gray-400"
                  : "bg-yellow-900 text-yellow-400"
            }`}
          >
            {show.status}
          </span>
        </div>
        {show.genres.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {show.genres.slice(0, 2).map((g) => (
              <span
                key={g}
                className="text-xs bg-gray-700 px-1.5 py-0.5 rounded"
              >
                {g}
              </span>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between">
          {show.rating > 0 && (
            <span className="text-xs text-yellow-400">★ {show.rating}</span>
          )}
          <button
            className="text-xs text-violet-400 hover:text-violet-300 disabled:opacity-50"
            disabled={isPending}
            onClick={() => toggleWatchlist(show.id)}
          >
            {isPending ? "..." : "+ Lista"}
          </button>
        </div>
      </div>
    </article>
  );
}

function PaginatedShows() {
  const [page, setPage] = useState(0);
  const { data: shows, isLoading, isFetching, error, isError } = useShows(page);

  return (
    <div className="space-y-4">
      {/* isLoading vs isFetching visible para los alumnos */}
      <div className="flex items-center gap-3 text-xs">
        <span
          className={`px-2 py-1 rounded ${isLoading ? "bg-yellow-900 text-yellow-300" : "bg-gray-800 text-gray-500"}`}
        >
          isLoading: {String(isLoading)}
        </span>
        <span
          className={`px-2 py-1 rounded ${isFetching ? "bg-blue-900 text-blue-300" : "bg-gray-800 text-gray-500"}`}
        >
          isFetching: {String(isFetching)}
        </span>
        <span className="text-gray-500">página {page + 1}</span>
      </div>

      {isError && (
        <div className="bg-red-950 border border-red-800 rounded p-4">
          <p className="text-red-300 text-sm">
            Error: {(error as Error).message}
          </p>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="bg-gray-800 rounded-lg h-64 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {shows?.map((show) => (
            <ShowCard key={show.id} show={show} />
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 justify-center pt-4">
        <button
          className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded disabled:opacity-50 text-sm"
          disabled={page === 0 || isFetching}
          onClick={() => setPage((p) => p - 1)}
        >
          ← Anterior
        </button>
        <button
          className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded disabled:opacity-50 text-sm"
          disabled={isFetching}
          onClick={() => setPage((p) => p + 1)}
        >
          Siguiente →
        </button>
      </div>
    </div>
  );
}

function SearchShows() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Debounce manual (en la app real usarían useDebounce de Clase 05)
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const {
    data: results,
    isLoading,
    isFetching,
    isFetched,
  } = useShowSearch(debouncedQuery);

  return (
    <div className="space-y-4">
      <div className="relative">
        <input
          type="text"
          placeholder="Buscar shows... (mínimo 2 caracteres)"
          className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {isFetching && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-violet-400 text-xs animate-pulse">
            buscando...
          </div>
        )}
      </div>

      {/* enabled: la query NO corre hasta que hay 2 caracteres */}
      {query.trim().length < 2 && query.length > 0 && (
        <p className="text-xs text-gray-500">
          Escribí al menos 2 caracteres para buscar
        </p>
      )}

      {isFetched && results?.length === 0 && (
        <p className="text-gray-400 text-sm">
          No se encontraron shows para "{debouncedQuery}"
        </p>
      )}

      {results && results.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {results.map((show) => (
            <ShowCard key={show.id} show={show} />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── App root ─────────────────────────────────────────────────────────────────

function AppContent() {
  const [view, setView] = useState<"browse" | "search">("browse");

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <header className="border-b border-gray-800 px-8 py-4 sticky top-0 bg-gray-950 z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-violet-400 font-bold text-xl">
              ShowVault — TanStack Query
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Abrí las DevTools (abajo a la derecha) para ver el estado de cada
              query
            </p>
          </div>
          <div className="flex gap-2">
            <button
              className={`px-4 py-2 rounded text-sm ${view === "browse" ? "bg-violet-600" : "bg-gray-800 hover:bg-gray-700"}`}
              onClick={() => setView("browse")}
            >
              Browse
            </button>
            <button
              className={`px-4 py-2 rounded text-sm ${view === "search" ? "bg-violet-600" : "bg-gray-800 hover:bg-gray-700"}`}
              onClick={() => setView("search")}
            >
              Buscar
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-8 space-y-6">
        <div className="bg-gray-900 rounded-lg p-4 text-xs space-y-1">
          <p className="text-yellow-400 font-medium">
            💡 Lo que TanStack Query maneja automáticamente:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-gray-400">
            <li>
              Caché de 5 min: navegá entre páginas y volvé — no recarga si los
              datos son frescos
            </li>
            <li>
              Background refetch: cambiá de tab y volvé — refetchea
              silenciosamente
            </li>
            <li>
              Deduplicación: si 2 componentes piden la misma query, solo hace 1
              request
            </li>
            <li>
              keepPreviousData: al cambiar de página, muestra la anterior
              mientras carga la nueva
            </li>
            <li>
              Hover en una tarjeta → prefetch del detalle (visible en DevTools)
            </li>
          </ul>
        </div>

        {view === "browse" ? <PaginatedShows /> : <SearchShows />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-right" />
    </QueryClientProvider>
  );
}
