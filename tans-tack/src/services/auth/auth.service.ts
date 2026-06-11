import { isAxiosError } from "axios";
import { http } from "../../settings/axiosConfig";

export const authServices = {
  loginService: async (user: { email: string; password: string }) => {
    const { password, email } = user;
    try {
      const response = await http.post("/auth/login", {
        password,
        email,
      });
      return response;
    } catch (error) {
      if (isAxiosError(error)) {
        if (error.response?.status === 500) {
          alert("Ups! Server Internal Error!");
        }
      }
    }
  },
};
