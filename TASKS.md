# ⚡ TanStack Query — Tasks

> **Clase 09** · Módulo 2 · Full Stack Developer

---

## 📋 Instrucciones generales

- Instalá las dependencias antes de arrancar: `pnpm add @tanstack/react-query @tanstack/react-query-devtools`
- Siempre configurá `ReactQueryDevtools` — es la herramienta principal para entender qué está pasando.
- El `queryFn` siempre debe llamar a un servicio, no a `fetch` o `axios` directamente.
- El `queryKey` debe incluir todos los parámetros del que depende la query.

---

## Kata 01 — Tu primer useQuery (migrando el hook de Clase 05)

**Tiempo estimado:** 30 min

### Contexto

Tenés este hook de Clase 05 y vas a migrarlo a TanStack Query. El objetivo es ver qué código desaparece.

```ts
// ANTES (Clase 05)
function usePosts() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)

    fetch('https://jsonplaceholder.typicode.com/posts?_limit=10', { signal: controller.signal })
      .then(r => r.json())
      .then(data => { setPosts(data); setLoading(false) })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); setLoading(false) })

    return () => controller.abort()
  }, [])

  return { posts, loading, error }
}
```

### Requerimientos

1. Creá un servicio `postsService.getAll()` que use la instancia de Axios.

2. Migrá `usePosts` a TanStack Query:
   ```ts
   function usePosts() {
     return useQuery({
       queryKey: ['posts'],
       queryFn: () => postsService.getAll(),
     })
   }
   ```

3. Configurá el `QueryClient` con:
   - `staleTime: 1000 * 30` (30 segundos)
   - `retry: 1`

4. En el componente, manejá los estados con `isLoading`, `isError`, `data`.

5. Abrí las DevTools de TanStack Query y verificá:
   - Que la query `['posts']` aparece.
   - Que el estado cambia de `loading` → `success`.
   - Si cambiás de tab y volvés, aparece un refetch en background.

6. Contá cuántas líneas de código eliminaste vs el hook manual.

---

## Kata 02 — queryKey dinámica: Paginación

**Tiempo estimado:** 35 min

### Contexto

La API de DummyJSON soporta paginación con `skip` y `limit`.

```
GET https://dummyjson.com/products?limit=12&skip=0
GET https://dummyjson.com/products?limit=12&skip=12
```

### Requerimientos

1. Creá el servicio:
   ```ts
   const productsService = {
     getPage: (page: number, limit = 12) => {
       const skip = page * limit
       return http.get(`/products?limit=${limit}&skip=${skip}`).then(r => r.data.products)
     },
   }
   ```

2. Creá el hook:
   ```ts
   function useProducts(page: number) {
     return useQuery({
       queryKey: ['products', page],
       queryFn: () => productsService.getPage(page),
       placeholderData: keepPreviousData,  // muestra la página anterior mientras carga
     })
   }
   ```

3. Construí un componente de paginación con botones "Anterior" / "Siguiente".

4. **Verificá en DevTools** que:
   - Cada página tiene su propia entrada en el caché (`['products', 0]`, `['products', 1]`, etc.)
   - Al volver a una página ya visitada, `isFetching` es `false` (viene del caché)
   - Al ir a una página nueva, `isLoading` es `true` la primera vez

5. Agragá un botón "Prefetch siguiente página" que cargue la siguiente página sin navegarla todavía.

### Pregunta de reflexión

> ¿Cuál es la diferencia entre `isLoading` e `isFetching` al navegar entre páginas con `keepPreviousData`?

---

## Kata 03 — useMutation + invalidación de caché

**Tiempo estimado:** 45 min

### Contexto

JSONPlaceholder acepta POST/PUT/DELETE aunque no persiste los datos realmente. Vamos a crear un gestor de posts con lista + formulario de creación.

```
GET  https://jsonplaceholder.typicode.com/posts?_limit=10
POST https://jsonplaceholder.typicode.com/posts
DELETE https://jsonplaceholder.typicode.com/posts/:id
```

### Requerimientos

1. Creá el servicio:
   ```ts
   const postsService = {
     getAll: () => http.get<Post[]>('/posts?_limit=10').then(r => r.data),
     create: (post: CreatePostDto) => http.post<Post>('/posts', post).then(r => r.data),
     delete: (id: number) => http.delete(`/posts/${id}`),
   }
   ```

2. Tres hooks:
   ```ts
   function usePosts()  // useQuery(['posts'])
   function useCreatePost()  // useMutation + invalidar ['posts']
   function useDeletePost()  // useMutation + invalidar ['posts']
   ```

3. UI con:
   - Lista de posts con botón "Eliminar" en cada uno.
   - Formulario de creación (título + body).
   - Mientras `isPending` de la mutación: botón deshabilitado + texto "Guardando...".

4. **Optimistic update**: cuando el usuario crea un post, actualiza el caché **antes** de que llegue la respuesta del servidor:
   ```ts
   useMutation({
     mutationFn: postsService.create,
     onMutate: async (newPost) => {
       await queryClient.cancelQueries({ queryKey: ['posts'] })
       const prevPosts = queryClient.getQueryData<Post[]>(['posts'])
       queryClient.setQueryData<Post[]>(['posts'], old => [
         { ...newPost, id: Date.now() },
         ...(old ?? []),
       ])
       return { prevPosts }
     },
     onError: (_err, _post, context) => {
       // Si falla, revertimos
       queryClient.setQueryData(['posts'], context?.prevPosts)
     },
     onSettled: () => {
       queryClient.invalidateQueries({ queryKey: ['posts'] })
     },
   })
   ```

5. Abrí DevTools y observá cómo el caché se actualiza antes de que llegue la respuesta.

---

## 🏆 Proyecto Integrador — ShowVault con TanStack Query + Zustand

**Tiempo estimado:** 2 horas

### Contexto

Tomás el Technical Challenge de Clase 05 (ShowVault) y lo actualizás con la arquitectura completa: **Axios (Clase 08) + TanStack Query (Clase 09) + Zustand (Clase 07)**.

### División de responsabilidades

| Estado | Herramienta | Ejemplo |
|---|---|---|
| Shows de la API | TanStack Query | `useShows`, `useShowDetail`, `useShowSearch` |
| Watchlist del usuario | Zustand + persist | `useWatchlistStore` |
| Usuario autenticado | Zustand + persist | `useAuthStore` |
| Tema de la app | Zustand + persist | `useThemeStore` |

### Requerimientos

#### 1. Setup

- Configurá `QueryClient` con `staleTime: 5 minutos` y `gcTime: 10 minutos`.
- Agregá `ReactQueryDevtools`.
- Mantené el `useCarritoStore` y `useAuthStore` de Zustand sin cambios.

#### 2. Hooks de TanStack Query

```ts
// hooks/useShows.ts
export function useShows(page = 0) {
  return useQuery({
    queryKey: ['shows', page] as const,
    queryFn: () => showsService.getAll(page),
    placeholderData: keepPreviousData,
  })
}

// hooks/useShowSearch.ts
export function useShowSearch(query: string) {
  return useQuery({
    queryKey: ['shows', 'search', query] as const,
    queryFn: () => showsService.search(query),
    enabled: query.trim().length >= 2,
    staleTime: 1000 * 30,
  })
}

// hooks/useShowDetail.ts
export function useShowDetail(id: number) {
  return useQuery({
    queryKey: ['show', id] as const,
    queryFn: () => showsService.getById(id),
    enabled: id > 0,
  })
}
```

#### 3. Prefetch en hover

En la grilla de shows, cuando el usuario hace hover sobre una tarjeta, prefetcheá el detalle:

```ts
const qc = useQueryClient()

const handleMouseEnter = () => {
  qc.prefetchQuery({
    queryKey: ['show', show.id],
    queryFn: () => showsService.getById(show.id),
  })
}
```

#### 4. Página de detalle (ruta `/shows/:id`)

- Usá `useShowDetail(Number(id))`.
- Mostrá skeleton mientras `isLoading`.
- Mostrá el show con: imagen, géneros, rating, resumen, temporadas y cast.
- Botón "Agregar a mi lista" que usa `useWatchlistStore`.
- Si el show ya está en la lista, mostrar "En mi lista ✓".

#### 5. Búsqueda con `useSearchParams`

- La página `/shows` tiene un `<input>` de búsqueda.
- El query se guarda en la URL: `/shows?q=breaking`.
- Usá `useShowSearch(q)` cuando hay query, `useShows(page)` cuando no.

#### 6. Página protegida (`/my-list`)

- Solo accesible si `useAuthStore(s => s.isAuthenticated)`.
- Si no está autenticado → redirige a `/login`.
- Muestra la watchlist del usuario con `useWatchlistStore`.
- Cada item tiene botón "Quitar de mi lista".

### Evidencia de que la arquitectura está bien

- [ ] Las DevTools de TanStack Query muestran todas las queries activas.
- [ ] Al navegar de `/shows` a `/shows/42` y volver, no hay spinner (caché).
- [ ] Al hacer hover en una tarjeta antes de hacer click, el detalle carga instantáneamente.
- [ ] La watchlist persiste entre recargas (Zustand + persist).
- [ ] El carrito y la auth son Zustand, no están en el caché de TanStack Query.

---

## 🧠 Preguntas de defensa

1. ¿Cuál es la diferencia entre `staleTime` y `gcTime`? Si `staleTime` es mayor que `gcTime`, ¿qué pasaría?

2. Tenés una query `['user', userId]`. El usuario cambia su perfil y hacés `mutate`. ¿Qué preferís: `invalidateQueries` o `setQueryData`? ¿Cuándo usarías uno vs el otro?

3. ¿Por qué `enabled: !!userId` es un patrón importante? ¿Qué pasaría si no lo tuvieras en una query que depende del usuario autenticado?

4. Un compañero propone poner el carrito en TanStack Query en vez de Zustand. ¿Estás de acuerdo? ¿Por qué?

5. ¿Qué problema resuelve `placeholderData: keepPreviousData` en paginación? ¿Qué UX mejora?

6. Describí el flujo completo de un optimistic update: ¿qué pasa si la mutación tiene éxito? ¿y si falla?
