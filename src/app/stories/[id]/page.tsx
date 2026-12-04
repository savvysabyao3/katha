import { notFound } from "next/navigation";
import { StoryReader } from "@/components/story-reader";
import { getLibrary, getChapterHtml } from "@/lib/library";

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
  const chapter = story.chapters[0];
  if (!chapter) notFound();
  const html = await getChapterHtml(story, chapter);
  const nextStory = stories[(stories.findIndex(s => s.id === id) + 1) % stories.length];
  return <StoryReader key={`${story.id}/${chapter.id}`} story={story} chapter={chapter} fandom={fandom} html={html} nextStory={nextStory?.id === story.id ? undefined : nextStory} />;
}
