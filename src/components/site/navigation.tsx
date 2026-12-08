import { ArrowRight, ArrowUpRight, ChevronDown, Menu } from "lucide-react";
import { useMatches, useRouterState } from "@tanstack/react-router";
import { BRAND_MARK } from "@/lib/brand";
import { AVAILABLE_PROJECT_IDS, PROJECTS, isMonitorProject, projectPath } from "@/lib/projects";
import { persistLocale, swapLocalePath, LOCALES, LANGUAGE_TAG, LANGUAGE_NAME } from "@/lib/site";
import { AgentAnalysisLanguage } from "../agent-analysis-language";
import { calculatorCopy } from "../hardware-calculator-copy";
import { MonitoringViews, monitorViewCopy } from "../monitor-views";
import { ProjectRequest } from "../project-request";
import { projectsCopy } from "../projects-copy";
import { simpleCopy } from "../simple-ui";
import { AccountMenu } from "./account-menu";
import { useLocale } from "./locale";
import { localizeValue } from "./localization";

export function LanguageSwitch() {
  const { locale, en } = useLocale();
  const path = useRouterState({
    select: (s) =>
      s.location.pathname +
      s.location.searchStr +
      (s.location.hash ? `#${s.location.hash.replace(/^#/, "")}` : ""),
  });
  return (
    <details className="language-picker">
      <summary aria-label={localizeValue(en ? "Language" : "语言", locale)}>
        {LANGUAGE_NAME[locale]} <span aria-hidden="true">▾</span>
      </summary>
      <div className="language-options">
        {LOCALES.map((item) => (
          <a
            key={item}
            href={swapLocalePath(path, item)}
            hrefLang={LANGUAGE_TAG[item]}
            lang={LANGUAGE_TAG[item]}
            aria-current={locale === item ? "page" : undefined}
            className={locale === item ? "is-active" : undefined}
            onClick={() => persistLocale(item)}
          >
            {LANGUAGE_NAME[item]}
          </a>
        ))}
      </div>
    </details>
  );
}

function navCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;
}

export function SiteNav() {
  const { locale, en } = useLocale();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const articleProject = useMatches({
    select: (matches) => matches.find((match) => match.routeId === "/$locale/learn/{-$slug}")?.loaderData?.article?.project,
  });
  const projectId = pathname.match(/\/projects\/([^/]+)/)?.[1] ?? articleProject;
  const project = isMonitorProject(projectId) ? projectId : undefined;
  const views = monitorViewCopy(locale);
  const filteredProject = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("project"),
  });
  const viewProject =
    project ??
    (filteredProject === "iota" || isMonitorProject(filteredProject) ? filteredProject : undefined);
  const overviewPreview = useRouterState({
    select: (s) => new URLSearchParams(s.location.searchStr).get("overview") === "1",
  });
  const overviewView =
    pathname.endsWith("/overview") || (pathname.endsWith("/review") && overviewPreview);
  const deviceView = /\/(devices|machines|review)$/.test(pathname) && !overviewView;
  const links: ReadonlyArray<readonly [string, string]> = [
    [`/${locale}/learn`, simpleCopy(locale).help],
    [`/${locale}/faq`, localizeValue(en ? "FAQ" : "常见问题", locale)],
    [`/${locale}/downloads`, localizeValue(en ? "Downloads" : "工具下载", locale)],
    [`/${locale}/blog`, localizeValue(en ? "Blog" : "博客", locale)],
    [`/${locale}/privacy`, localizeValue(en ? "Privacy" : "隐私说明", locale)],
  ];
  return (
    <nav className="site-nav" aria-label={localizeValue(en ? "Main navigation" : "主导航", locale)}>
      <div className="site-brand-group">
        <a
          className="site-brand"
          aria-label="IOTA Watch"
          href={`/${locale}`}
          aria-current={pathname === `/${locale}` ? "page" : undefined}
        >
          <span>
            <img src={BRAND_MARK} width={36} height={36} alt="" aria-hidden="true" />
          </span>
          IOTA <b>Watch</b>
        </a>
        <AgentAnalysisLanguage />
        <MonitoringViews
          current={overviewView ? "overview" : deviceView ? "devices" : "projects"}
          project={viewProject}
        />
        {!deviceView &&
          !overviewView &&
          !pathname.includes("/calculator") &&
          !pathname.endsWith("/projects") && <ProjectSwitch path={pathname} projectId={projectId} />}
      </div>
      <div className="site-links">
        <LanguageSwitch />
        <AccountMenu />
        <details className="mobile-nav">
          <summary aria-label={localizeValue(en ? "Navigation menu" : "导航菜单", locale)}>
            <Menu size={20} />
          </summary>
          <div className="site-menu-panel">
            <section className="site-menu-group" aria-label={views.menuProjects}>
              <h2>{views.menuProjects}</h2>
              {AVAILABLE_PROJECT_IDS.map((id) => (
                <a key={id} href={projectPath(locale, id)}>
                  <span>{PROJECTS[id].name}</span>
                  <ArrowUpRight size={14} />
                </a>
              ))}
            </section>
            <section className="site-menu-group" aria-label={views.menuResources}>
              <h2>{views.menuResources}</h2>
              {links.map(([href, label]) => (
                <a key={href} href={href} aria-current={navCurrent(pathname, href)}>
                  <span>{label}</span>
                  <ArrowUpRight size={14} />
                </a>
              ))}
            </section>
            <div className="site-menu-language">
              <LanguageSwitch />
            </div>
          </div>
        </details>
      </div>
    </nav>
  );
}

export function SiteFooter() {
  const { locale, en } = useLocale();
  return (
    <>
      <footer className="site-footer">
        <div>
          <b>IOTA Watch</b>
          <p>{simpleCopy(locale).independent}</p>
        </div>
        <div>
          <a href={`/${locale}/projects`}>{projectsCopy[locale].projects}</a>
          <a href={`/${locale}/calculator`}>{calculatorCopy.entry[locale]}</a>
          <a href={`/${locale}/network`}>{localizeValue(en ? "Network" : "全网", locale)}</a>
          <a href={`/${locale}/learn`}>{localizeValue(en ? "Help" : "使用说明", locale)}</a>
          <a href={`/${locale}/blog`}>{localizeValue(en ? "Blog" : "博客", locale)}</a>
          <a href={`/${locale}/downloads`}>
            {localizeValue(en ? "Downloads" : "工具下载", locale)}
          </a>
          <a href={`/${locale}/privacy`}>{localizeValue(en ? "Privacy" : "隐私说明", locale)}</a>
          <a href="https://github.com/molimao/iota" rel="noreferrer" target="_blank">
            GitHub
          </a>
          <ProjectRequest />
        </div>
      </footer>
    </>
  );
}

function ProjectSwitch({ path, projectId }: { path: string; projectId: string | undefined }) {
  const { locale } = useLocale();
  const selected = isMonitorProject(projectId) ? projectId : undefined;
  const c = projectsCopy[locale];
  return (
    <details className="project-picker">
      <summary aria-label={c.projects}>
        {selected ? PROJECTS[selected].name : path.endsWith("/projects") ? c.projects : "IOTA"}
        <ChevronDown size={13} />
      </summary>
      <div className="project-options">
        {AVAILABLE_PROJECT_IDS.map((id) => (
          <a
            key={id}
            href={projectPath(locale, id)}
            aria-current={
              selected === id || (!selected && !path.endsWith("/projects") && id === "iota")
                ? "page"
                : undefined
            }
          >
            <b>{PROJECTS[id].name}</b>
            <small>{PROJECTS[id].detail}</small>
          </a>
        ))}
        <a href={`/${locale}/projects`}>
          {c.back}
          <ArrowRight size={14} />
        </a>
      </div>
    </details>
  );
}
