import { dataService } from "../services/dataService";

/**
 * Obtiene el rol y nombre del usuario.
 * Devuelve objeto { rol, nombre }
 */
export async function getUserRole(userId) {
  return await dataService.getProfile(userId);
}