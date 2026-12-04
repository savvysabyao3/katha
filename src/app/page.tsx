import { LibraryView } from "@/components/library-view";
import { getLibrary } from "@/lib/library";

export default async function HomePage() {
  return <LibraryView library={await getLibrary()} />;
}
