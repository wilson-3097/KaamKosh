import { useCountUp } from "@/lib/motion.ts";

/** A figure that counts up once per session (`id`), then shows `value` at once. Mount it only with a real value. */
export function Count({
  value,
  id,
  format = String,
}: {
  value: number;
  id: string;
  format?: (n: number) => string;
}) {
  return <>{format(useCountUp(value, id))}</>;
}
