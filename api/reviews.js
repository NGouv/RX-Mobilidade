export default async function handler(request, response) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  const placeId = process.env.GOOGLE_PLACE_ID;
  if (!key || !placeId) return response.status(503).json({ reviews: [], rating: null });

  try {
    const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=pt-BR`;
    const apiResponse = await fetch(url, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "rating,reviews" } });
    if (!apiResponse.ok) throw new Error("Google Places request failed");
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
  } catch {
    return response.status(502).json({ reviews: [], rating: null });
  }
}
