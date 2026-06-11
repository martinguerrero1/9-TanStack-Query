import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authServices } from "../services/auth/auth.service";

type LoginDto = {
  email: string;
  password: string;
};

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (user: LoginDto) => authServices.loginService(user),

    onSuccess: () => {
      // Invalidar el caché de posts para que se recargue automáticamente
      queryClient.invalidateQueries({ queryKey: ["posts"] });
    },

    onError: (error) => {
      console.error("Error al crear post:", error.message);
    },
  });
}
