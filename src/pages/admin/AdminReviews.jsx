import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

const PAGE_SIZE = 20;
const dateFormat = new Intl.DateTimeFormat("en-PK", {
  timeZone: "Asia/Karachi",
  dateStyle: "medium",
});

export default function AdminReviews() {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const first = page * PAGE_SIZE;
    supabase.from("reviews")
      .select("id, rating, comment, created_at, orders(order_number), profiles(full_name)")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(first, first + PAGE_SIZE)
      .abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (!controller.signal.aborted) setResult({ page, retry, data, error });
      });
    return () => controller.abort();
  }, [page, retry]);

  const current = result?.page === page && result.retry === retry ? result : null;
  const reviews = current?.data?.slice(0, PAGE_SIZE) ?? [];

  return (
    <section>
      <h1 className="mb-6 text-3xl font-bold">Order reviews</h1>
      {!current && <p role="status" className="text-gray-300">Loading reviews…</p>}
      {current?.error && (
        <div role="alert" className="mb-4 text-red-400">
          Could not load reviews. <button className="underline" onClick={() => setRetry((value) => value + 1)}>Try again</button>
        </div>
      )}
      {current && !current.error && reviews.length === 0 && (
        <p className="text-gray-300">{page === 0 ? "No reviews yet." : "No reviews on this page."}</p>
      )}
      <ul className="space-y-4">
        {reviews.map((review) => (
          <li key={review.id} className="rounded-2xl border border-gray-800 bg-gray-900 p-5">
            <div className="flex flex-wrap justify-between gap-3">
              <div>
                <h2 className="break-all font-semibold">{review.orders?.order_number ?? "Order unavailable"}</h2>
                <p className="mt-1 text-sm text-gray-400">
                  {review.profiles?.full_name ?? "Customer"} · {dateFormat.format(new Date(review.created_at))}
                </p>
              </div>
              <p className="font-medium text-orange-400">{review.rating} out of 5 stars</p>
            </div>
            {review.comment && <p className="mt-3 whitespace-pre-wrap break-words text-gray-200">{review.comment}</p>}
          </li>
        ))}
      </ul>
      {(page > 0 || current?.data?.length > PAGE_SIZE) && (
        <nav aria-label="Review pages" className="mt-6 flex items-center gap-4">
          <button disabled={page === 0 || !current} onClick={() => setPage(page - 1)} className="rounded-lg border border-gray-700 px-4 py-2 disabled:opacity-40">Previous</button>
          <span className="text-gray-300">Page {page + 1}</span>
          <button disabled={!current || (current.data?.length ?? 0) <= PAGE_SIZE} onClick={() => setPage(page + 1)} className="rounded-lg border border-gray-700 px-4 py-2 disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
}
