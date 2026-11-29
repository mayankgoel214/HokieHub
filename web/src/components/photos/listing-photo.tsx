import type { Photo } from "@/lib/types";

/**
 * A plain img on purpose: the API already sized and compressed every photo (decision 16), so an
 * image optimizer would only add a second copy. width and height reserve the space up front.
 */
export function ListingPhoto({ photo, alt, className, eager = false }: { photo: Photo; alt: string; className?: string; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already resized server-side; see above
    <img
      src={photo.url}
      width={photo.width}
      height={photo.height}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
    />
  );
}
