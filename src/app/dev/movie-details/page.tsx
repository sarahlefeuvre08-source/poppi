import { notFound } from "next/navigation";
import { connection } from "next/server";

import { MovieDetailsVisualQa } from "@/components/movies/movie-details-visual-qa";

export default async function MovieDetailsVisualQaPage() {
  await connection();
  if (process.env.NODE_ENV !== "development") notFound();
  return <MovieDetailsVisualQa />;
}
