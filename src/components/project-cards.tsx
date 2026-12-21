import { isPoolProject } from "@/lib/pool-projects";
import { poolEditorial } from "./pool-copy";
import { ProjectAccessLabel } from "./onboarding";
import { isPlatform } from "@/lib/platforms";
import { platformCopy, platformEditorial } from "./platform-copy";
import { editorialCopy, projectEditorial } from "./project-editorial";
import { useLocale } from "./site/locale";
import { projectsCopy } from "./projects-copy";
import { simpleCopy } from "./simple-ui";
import { ArrowUpRight, Cpu, Pickaxe } from "lucide-react";
import { AVAILABLE_PROJECT_IDS, PROJECTS, projectPath } from "@/lib/projects";

export function ProjectCards({ compact = false }: { compact?: boolean }) {
  const { locale } = useLocale(),
    c = projectsCopy[locale];
  return (
    <div className={`project-cards${compact ? " compact" : ""}`}>
      {(compact ? AVAILABLE_PROJECT_IDS.slice(0, 4) : AVAILABLE_PROJECT_IDS).map((id) => (
        <a className="project-card" key={id} href={projectPath(locale, id)}>
          <div className="project-card-top">
            <span className="project-symbol">
              {id !== "xid" && id !== "quantus" && id !== "noid" ? <Cpu /> : <Pickaxe />}
            </span>
            <span className="project-kind">
              {id === "akash"
                ? platformCopy(locale).cloud
                : id === "vast"
                  ? platformCopy(locale).rental
                  : id === "golem"
                    ? platformCopy(locale).distributed
                    : id === "ionet"
                      ? editorialCopy(locale).gpu
                      : id === "nosana"
                        ? editorialCopy(locale).gpu
                        : id === "iota"
                            ? c.training
                            : id === "flyai"
                              ? c.compute
                              : c.mining}
            </span>
          </div>
          <h2>{PROJECTS[id].name}</h2>
          <p>
            {isPoolProject(id)
              ? poolEditorial[id].summary[locale]
              : isPlatform(id)
                ? platformEditorial[id].summary[locale]
                : id === "xds"
                  ? projectEditorial.xds.summary[locale]
                  : simpleCopy(locale).projectSummary[id]}
          </p>
          <ProjectAccessLabel project={id} />
          <span className="project-card-link">
            {c.open}
            <ArrowUpRight size={18} />
          </span>
        </a>
      ))}
    </div>
  );
}
