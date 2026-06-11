# ⚡ Semana 7 — TanStack Query

> **Módulo 2 · Full Stack Developer** — React · TypeScript · TailwindCSS  
> Duración: 1 día intensivo · **Teoría integrada con live coding.**

---

## 🎯 Objetivo de la clase

Entender qué problema resuelve TanStack Query, migrar los hooks manuales de Clase 05-08 a `useQuery`/`useMutation`, y configurar caché, invalidación y DevTools.

Al terminar, tenés que poder:

1. Configurar `QueryClient` + `QueryClientProvider` en `main.tsx`.
2. Usar `useQuery` para reemplazar `useEffect + useState + loading/error`.
3. Usar `useMutation` para POST/PUT/DELETE con `onSuccess` que invalida el caché.
4. Entender `queryKey` como identificador de caché.
5. Configurar `staleTime` y `gcTime` para controlar el comportamiento del caché.
6. Integrar TanStack Query con la capa de servicios de Clase 08.

---

# 📚 PARTE TEÓRICA

---

## 1. El dolor que ya conocés

Después de Clases 05-08, escribiste esto muchas veces:

```ts
// Lo que escribís manualmente hoy
function useShows(page: number) {
  const [shows, setShows] = useState<Show[]>([])
  const [status, setStatus] = useState<'idle' | 'pending' | 'fulfilled' | 'rejected'>('idle')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setStatus('pending')
    setError(null)

    showsService.getAll(page)
      .then(data => {
        setShows(data)
        setStatus('fulfilled')
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err.message)
          setStatus('rejected')
        }
      })

    return () => controller.abort()
  }, [page])

  return { shows, status, error }
}
```

**Problemas que este código NO resuelve:**

| Problema | Tu código manual |
|---|---|
| Si navegás a otra página y volvés, ¿recarga? | Siempre vuelve a pedir |
| ¿Los datos se sincronizan cuando el tab vuelve a tener foco? | No |
| ¿Hay retry automático si falla? | No |
| ¿Se evita hacer el mismo fetch si dos componentes lo piden al mismo tiempo? | No |
| ¿Qué pasa con datos desactualizados mientras llega la nueva respuesta? | Se pierde el valor anterior |
| ¿Hay DevTools para ver el estado de cada query? | No |

---

## 2. TanStack Query al rescate

```ts
// Lo mismo, con TanStack Query
import { useQuery } from '@tanstack/react-query'

function useShows(page: number) {
  return useQuery({
    queryKey: ['shows', page],           // identificador de caché
    queryFn: () => showsService.getAll(page),
  })
}
```

Y en el componente:

```tsx
function ShowGrid() {
  const { data: shows, isLoading, error, isError } = useShows(0)

  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message={error.message} />
  return <Grid shows={shows} />
}
```

Lo que `useQuery` da gratis:
- **Caché**: si ya pediste `['shows', 0]` antes, usa el valor cacheado mientras refresca en background
- **Deduplicación**: si 10 componentes piden `['shows', 0]` al mismo tiempo, solo hace **1** request
- **Background refetch**: cuando el tab recupera el foco, refetchea en background sin mostrar loading
- **Retry automático**: si falla, reintenta 3 veces con backoff exponencial
- **Estado anterior visible**: mientras carga la nueva página, muestra los datos de la página anterior (`keepPreviousData`)
- **DevTools**: podés inspeccionar cada query, ver su estado, invalidarla manualmente

---

## 3. Setup inicial

### Instalación

```bash
pnpm add @tanstack/react-query @tanstack/react-query-devtools
```

### Configuración en main.tsx

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,    // 5 minutos: los datos se consideran frescos
      gcTime: 1000 * 60 * 10,       // 10 minutos: después de esto, se limpian de memoria
      retry: 2,                     // 2 reintentos si falla (default: 3)
      refetchOnWindowFocus: true,   // refetchear cuando el tab recupera foco (default: true)
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <App />
    <ReactQueryDevtools initialIsOpen={false} />
  </QueryClientProvider>
)
```

---

## 4. `queryKey` — la clave de todo

El `queryKey` es el identificador único del caché. Se compone de un array:

```ts
// Queries con diferentes keys = diferentes entradas en caché
['shows']                    // todos los shows
['shows', 0]                 // shows página 0
['shows', 1]                 // shows página 1
['shows', { genre: 'Drama' }]  // shows filtrados
['show', 42]                 // show con id 42
['show', 42, 'seasons']      // temporadas del show 42
```

**Regla**: si la query depende de un parámetro, ese parámetro debe estar en el `queryKey`.

```ts
// ✅ Correcto: page está en la key
useQuery({
  queryKey: ['shows', page],
  queryFn: () => showsService.getAll(page),
})

// ❌ Incorrecto: si page cambia, no refetchea (la key no cambió)
useQuery({
  queryKey: ['shows'],
  queryFn: () => showsService.getAll(page),
})
```

---

## 5. `useQuery` — anatomía completa

```ts
const {
  data,          // los datos cuando status === 'success'
  error,         // el error cuando status === 'error'
  isLoading,     // true cuando está cargando POR PRIMERA VEZ (sin datos en caché)
  isFetching,    // true cuando está cargando (incluso si ya hay datos en caché)
  isError,       // true cuando status === 'error'
  isSuccess,     // true cuando status === 'success'
  refetch,       // función para forzar un refetch manual
  status,        // 'pending' | 'success' | 'error'
} = useQuery({
  queryKey: ['shows', page],
  queryFn: () => showsService.getAll(page),
  staleTime: 1000 * 60,          // override del default para esta query
  enabled: !!userId,             // la query solo corre si enabled === true
  select: (data) => data.slice(0, 5),  // transforma los datos antes de retornarlos
  placeholderData: keepPreviousData,   // muestra datos anteriores mientras carga
})
```

### `isLoading` vs `isFetching`

```
Primera carga (sin caché):
  isFetching: true
  isLoading: true   ← solo true si NO hay datos en caché

Refetch en background (hay datos en caché):
  isFetching: true
  isLoading: false  ← NO es true porque YA hay datos para mostrar
```

> 💡 Para mostrar un spinner al usuario, usá `isLoading`. Para mostrar un indicador sutil de "actualizando", usá `isFetching`.

---

## 6. `useMutation` — crear, actualizar, eliminar

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query'

function useCreatePost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (newPost: CreatePostDto) => postsService.create(newPost),

    onSuccess: () => {
      // Invalidar el caché de posts para que se recargue automáticamente
      queryClient.invalidateQueries({ queryKey: ['posts'] })
    },

    onError: (error) => {
      console.error('Error al crear post:', error.message)
    },
  })
}
```

```tsx
function CreatePostForm() {
  const { mutate: createPost, isPending, error } = useCreatePost()

  const handleSubmit = (data: CreatePostDto) => {
    createPost(data, {
      onSuccess: () => {
        // onSuccess también se puede poner acá (por componente)
        toast.success('Post creado')
        router.push('/posts')
      },
    })
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* ... */}
      <button type="submit" disabled={isPending}>
        {isPending ? 'Creando...' : 'Crear post'}
      </button>
    </form>
  )
}
```

---

## 7. Invalidación y sincronización del caché

```ts
const queryClient = useQueryClient()

// Invalidar todas las queries con 'shows' en la key
queryClient.invalidateQueries({ queryKey: ['shows'] })

// Invalidar una query específica
queryClient.invalidateQueries({ queryKey: ['show', 42] })

// Actualizar el caché directamente sin refetch (optimistic update)
queryClient.setQueryData(['shows'], (old: Show[]) => [newShow, ...old])

// Prefetch: cargar datos antes de que el usuario los necesite
queryClient.prefetchQuery({
  queryKey: ['show', showId],
  queryFn: () => showsService.getById(showId),
})
```

---

## 8. Integración con la capa de servicios de Clase 08

El objetivo es que TanStack Query sea el **gestor de estado del servidor** (server state), mientras Zustand maneja el **estado del cliente** (client state).

```
Estado del servidor (TanStack Query):
  Shows de la API, detalles de shows, resultados de búsqueda
  → Se cachea, se refresca, se invalida

Estado del cliente (Zustand):
  Carrito, usuario autenticado, tema, preferencias
  → Se persiste en localStorage, se muestra inmediatamente
```

```ts
// hooks/useShows.ts — con TanStack Query
import { useQuery } from '@tanstack/react-query'
import { showsService } from '../services/shows/shows.service'

export function useShows(page = 0) {
  return useQuery({
    queryKey: ['shows', page] as const,
    queryFn: () => showsService.getAll(page),
    staleTime: 1000 * 60 * 5,   // los shows no cambian mucho, 5 min está bien
  })
}

export function useShowDetail(id: number) {
  return useQuery({
    queryKey: ['show', id] as const,
    queryFn: () => showsService.getById(id),
    enabled: id > 0,
  })
}

export function useShowSearch(query: string) {
  return useQuery({
    queryKey: ['shows', 'search', query] as const,
    queryFn: () => showsService.search(query),
    enabled: query.trim().length >= 2,   // solo buscar con al menos 2 chars
    staleTime: 1000 * 30,                // resultados de búsqueda: 30 seg
  })
}
```

---

## 9. Comparación final: antes y después

```
Clase 05 — Custom hooks con fetch manual:
  useEffect + useState × 3 + AbortController + cleanup
  → Funciona pero repetitivo

Clase 06 — useReducer + RTK async:
  pending/fulfilled/rejected en el reducer + createAsyncThunk
  → Más estructurado, pero boilerplate

Clase 08 — Axios + servicios:
  Separó HTTP de la UI, DTO → dominio
  → Arquitectura limpia, pero el estado sigue siendo manual

Clase 09 — TanStack Query:
  queryFn apunta al servicio, useQuery maneja todo el estado
  → La arquitectura limpia + estado del servidor gestionado automáticamente
```

---

## 📋 Checklist de salida

- [ ] `QueryClient` configurado con `defaultOptions` en `main.tsx`.
- [ ] `ReactQueryDevtools` visible en desarrollo.
- [ ] Entiendo la diferencia entre `isLoading` e `isFetching`.
- [ ] El `queryKey` incluye todos los parámetros de los que depende la query.
- [ ] `useMutation` invalida el caché con `invalidateQueries` en `onSuccess`.
- [ ] Los hooks de datos (`useShows`, `useShowDetail`) son wrappers de `useQuery` que llaman a los servicios.
- [ ] Zustand sigue manejando el estado del cliente (carrito, auth).
- [ ] TanStack Query maneja el estado del servidor (shows, posts, datos de API).
