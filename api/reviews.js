import { HttpError, requireMethod, sendError } from "../lib/server/supabase.mjs";

export default async function handler(request, response) {
  try {
    requireMethod(request, ["GET"]);
    const key = process.env.GOOGLE_PLACES_API_KEY;
    const placeId = process.env.GOOGLE_PLACE_ID;
    if (!key || !placeId) throw new HttpError(503, "As avaliações externas estão temporariamente indisponíveis.");

    const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=pt-BR`;
    const apiResponse = await fetch(url, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,reviews" } });
    if (!apiResponse.ok) throw new HttpError(502, "Não foi possível carregar as avaliações externas.");
    const data = await apiResponse.json();
    const reviews = (data.reviews || []).filter((review) => review.rating === 5).map((review) => ({
      name: review.authorAttribution?.displayName || "Cliente",
      photo: review.authorAttribution?.photoUri || "",
      text: review.text?.text || "",
      relativeTime: review.relativePublishTimeDescription || "",
      rating: review.rating
    }));
    response.setHeader("Cache-Control", "s-maxage=86400");
    return response.status(200).json({ rating: data.rating, reviews });
  } catch (error) {
    return sendError(response, error);
  }
}
