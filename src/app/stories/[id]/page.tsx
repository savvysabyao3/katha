import { notFound } from "next/navigation";
import { StoryReader } from "@/components/story-reader";
import { getLibrary, getStoryHtml } from "@/lib/library";
import { basePath } from "@/lib/paths";

export const dynamicParams = false;

export async function generateStaticParams() {
  const library = await getLibrary();
  return library.stories.filter(s => s.available).map(s => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const library = await getLibrary();
  const story = library.stories.find(s => s.id === id && s.available);
  return { title: story?.title || "Story not found", description: story ? `Read ${story.title} in the Katha collection.` : undefined };
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const library = await getLibrary();
  const stories = library.stories.filter(s => s.available);
  const story = stories.find(s => s.id === id);
  if (!story) notFound();
  const fandom = library.fandoms.find(f => f.id === story.fandom)!;
  const html = (await getStoryHtml(id)).replaceAll("__KATHA_BASE_PATH__", basePath);
  const nextStory = stories[(stories.findIndex(s => s.id === id) + 1) % stories.length];
  return <StoryReader story={story} fandom={fandom} html={html} nextStory={nextStory?.id === story.id ? undefined : nextStory} />;
}
