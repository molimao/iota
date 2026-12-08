import type { ProjectId } from "@/lib/projects";
import { ProjectAboutSection } from "./project-about-section";
import { useLocale } from "./site/locale";
import { guidesForProject } from "./site/project-guides";

export function ProjectAbout({ project }: { project: ProjectId }) {
  const { locale } = useLocale();
  const guideLinks = guidesForProject(project).map((guide) => ({ slug: guide.slug, title: guide.title[locale] }));
  return <ProjectAboutSection project={project} guideLinks={guideLinks} />;
}
