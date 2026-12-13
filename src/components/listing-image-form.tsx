import { ImageUpload } from "@/components/image-upload";
import { mediaUrl } from "@/modules/media/images";
import { setListingImageAction } from "@/modules/admin/actions";

/** "Change photo" box on an admin row: pick an image, then save it to the expert or challenge. */
export function ListingImageForm({
  target,
  id,
  imageId,
  name,
}: {
  target: "expert" | "challenge";
  id: string;
  imageId: string | null;
  name: string;
}) {
  const kind = target === "expert" ? "photo" : "cover";
  return (
    <details className="mt-1 text-xs">
      <summary className="cursor-pointer font-semibold text-brand-ink underline">
        {imageId ? "Change" : "Add"} {target === "expert" ? "photo" : "cover image"}
      </summary>
      <form action={setListingImageAction} className="mt-2 w-56 space-y-2">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="target" value={target} />
        <ImageUpload kind={kind} name="imageId" url={mediaUrl(imageId)} label={`Image for ${name}`} />
        <button type="submit" className="min-h-8 rounded-md bg-ink px-3 font-semibold text-paper">
          Save image
        </button>
      </form>
    </details>
  );
}
