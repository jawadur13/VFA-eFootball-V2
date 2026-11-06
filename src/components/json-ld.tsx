import { serializeJsonLd } from "@/lib/structured-data";

/** Renders one JSON-LD block. The payload is escaped so it cannot close the tag. */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
