import { sendError, requireMethod, supabaseRequest } from "../lib/server/supabase.mjs";

export default async function handler(request, response) {
  try {
    requireMethod(request, ["GET"]);
    const { data } = await supabaseRequest(
      "/rest/v1/customer_reviews?select=customer_name,comment,rating,review_date&is_active=eq.true&order=sort_order.asc,created_at.desc",
      { serviceRole: false }
    );
    const reviews = (data || []).map((review) => ({
      name: review.customer_name,
      text: review.comment,
      rating: review.rating,
      relativeTime: review.review_date
    }));
    return response.status(200).json({ reviews });
  } catch (error) {
    return sendError(response, error);
  }
}
