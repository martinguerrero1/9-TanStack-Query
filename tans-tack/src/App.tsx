import { useState } from "react";
import "./App.css";
import { useShows } from "./hooks/useShows";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Show } from "./types/shows.types";
import { showsService } from "./services/shows/shows.services";
import { useLogin } from "./hooks/useAuth";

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

function App() {
  const { mutate, isPending, error } = useLogin();

  const handleSubmit = () => {
    mutate(
      { email, password },
      {
        onSuccess: () => {
          tost.alert("Login exitoso!");
          window.location.href = "/mi-perfil";
        },
      },
    );
  };

  return (
    <section id="center">
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          className="block mb-2 px-3 py-2 border rounded bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
        <input
          type="password"
          placeholder="Password"
          className="block mb-4 px-3 py-2 border rounded bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-violet-600 hover:bg-violet-500 rounded text-sm disabled:opacity-50"
          disabled={isPending}
        />
      </form>
      {/* <PaginatedShows /> */}
    </section>
  );
}

export default App;
