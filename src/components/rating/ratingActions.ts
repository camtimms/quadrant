import { deleteRating, saveRating } from "@/app/(app)/actions/rating";
import { attempt, notify } from "@/lib/notify";
import type {
  DeleteRatingState,
  RatingFormState,
} from "@/lib/validation/rating";

/**
 * The rating forms' server actions, with the save messages added (R111,
 * E92, task T59). The forms hand these to useActionState in place of the
 * plain actions, so every rating form says the same things in the same way.
 */

/**
 * Save a rating. A failure about one field comes back for the form to show
 * beside that field; any other failure is said in a message. If the server
 * cannot be reached at all, the form gets an ordinary failed answer, so it
 * stays as it was with everything typed (E92).
 *
 * There is no "saved" message: a successful save goes to My films or the
 * film page, which already says where the film landed (R23).
 */
export async function saveRatingWithMessages(
  previous: RatingFormState,
  formData: FormData,
): Promise<RatingFormState> {
  const result = await attempt(
    () => saveRating(previous, formData),
    (message): RatingFormState => ({
      status: "error",
      message,
      values: {
        quality: text(formData.get("quality")),
        enjoyment: text(formData.get("enjoyment")),
        review: text(formData.get("review")),
      },
    }),
  );
  if (result.status === "error" && !result.field) notify.failed(result.message);
  return result;
}

/** Delete a rating, saying whether it worked. */
export async function deleteRatingWithMessages(
  previous: DeleteRatingState,
  formData: FormData,
): Promise<DeleteRatingState> {
  const result = await attempt(
    () => deleteRating(previous, formData),
    (message): DeleteRatingState => ({ status: "error", message }),
    "delete",
  );
  if (result.status === "deleted") notify.saved("Rating deleted");
  if (result.status === "error") notify.failed(result.message);
  return result;
}

const text = (value: FormDataEntryValue | null) =>
  typeof value === "string" ? value : "";
