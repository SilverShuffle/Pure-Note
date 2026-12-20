import axios from "axios";
import { API_BASE } from "@/lib/config";

/** The word that has to be typed before the account is deleted. The server checks it too. */
export const DELETE_CONFIRMATION = "delete";

/** Case and surrounding spaces don't matter (phone keyboards capitalise the first letter). */
export const isDeleteConfirmed = (typed: string): boolean =>
  typed.trim().toLowerCase() === DELETE_CONFIRMATION;

/** Permanently deletes the signed-in account. Throws the axios error when the server refuses. */
export async function deleteAccount(token: string): Promise<void> {
  await axios.delete(`${API_BASE}/me`, {
    headers: { Authorization: token },
    data: { confirmation: DELETE_CONFIRMATION },
  });
}
