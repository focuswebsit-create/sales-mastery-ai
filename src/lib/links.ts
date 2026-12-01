export function assignmentHref(kind: string, ref: string) {
  if (kind === "quiz") return `/quizzes/${ref}`;
  if (kind === "objection") return `/objections/${ref}`;
  if (kind === "script") return `/scripts/${ref}`;
  if (kind === "content") return `/learn/${ref}`;
  if (kind === "simulation") { const [persona, difficulty] = ref.split(":"); return `/simulator?persona=${persona}&difficulty=${difficulty ?? 1}`; }
  return "/dashboard";
}
