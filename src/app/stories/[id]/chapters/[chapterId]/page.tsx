import { notFound } from "next/navigation";
import { StoryReader } from "@/components/story-reader";
import { getChapterHtml, getLibrary } from "@/lib/library";

export const dynamicParams = false;

export async function generateStaticParams() {
  const library = await getLibrary();
  return library.stories.filter(story => story.available).flatMap(story =>
    story.chapters.slice(1).map(chapter => ({ id: story.id, chapterId: chapter.id })),
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string; chapterId: string }> }) {
  const { id, chapterId } = await params;
  const library = await getLibrary();
  const story = library.stories.find(story => story.id === id && story.available);
  const chapter = story?.chapters.find(chapter => chapter.id === chapterId);
  return {
    title: story && chapter ? `${chapter.title} — ${story.title}` : "Chapter not found",
    description: story && chapter ? `Read ${chapter.title}, chapter ${story.chapters.indexOf(chapter) + 1} of ${story.title}.` : undefined,
  };
}

export default async function ChapterPage({ params }: { params: Promise<{ id: string; chapterId: string }> }) {
  const { id, chapterId } = await params;
  const library = await getLibrary();
  const stories = library.stories.filter(story => story.available);
  const story = stories.find(story => story.id === id);
  const chapter = story?.chapters.find(chapter => chapter.id === chapterId);
  if (!story || !chapter) notFound();
  const fandom = library.fandoms.find(fandom => fandom.id === story.fandom)!;
  const html = await getChapterHtml(story, chapter);
  const nextStory = stories[(stories.indexOf(story) + 1) % stories.length];
  return <StoryReader key={`${story.id}/${chapter.id}`} story={story} chapter={chapter} fandom={fandom} html={html} nextStory={nextStory?.id === story.id ? undefined : nextStory} />;
}
