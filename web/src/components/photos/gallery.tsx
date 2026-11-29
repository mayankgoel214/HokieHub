import { ListingPhoto } from "@/components/photos/listing-photo";
import type { Photo } from "@/lib/types";

/** Swipe sideways through the photos; each snaps into place. The first loads right away. */
export function Gallery({ photos, title }: { photos: Photo[]; title: string }) {
  return (
    <div className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" aria-label={`${photos.length} photos of ${title}`}>
      {photos.map((p, i) => (
        <div key={p.id} className="relative h-full w-full flex-none snap-center bg-stone-200">
          <ListingPhoto photo={p} alt={`${title}, photo ${i + 1} of ${photos.length}`} eager={i === 0} className="h-full w-full object-cover" />
        </div>
      ))}
    </div>
  );
}
