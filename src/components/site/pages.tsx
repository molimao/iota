import { calculatorCopy } from "../hardware-calculator-copy";
import { GuideNetworkCapacity } from "./guide-network-capacity";
import { AgentAnalysisLanguage } from "../agent-analysis-language";
import { logCopy } from "../log-analysis-copy";
import { BRAND_MARK } from "@/lib/brand";
import { iotaPublicFacts } from "@/lib/iota-public-facts";
import { adPrivacy, adLabels } from "@/lib/ads";
import { agentCopy } from "@/components/device-agent-copy";
import { analyticsPrivacy } from "@/lib/analytics-privacy";
import { proCopy } from "../pro-tools-copy";
import { MonitoringExample } from "../onboarding";
import { reportCopy } from "../daily-report-copy";
import { evidenceLabels } from "./core-evidence";
import { onboardingCopy } from "@/lib/onboarding";
import { IotaPublicLookupForm } from "../iota-public-lookup-form";
import { DiscoveryQuestions } from "../discovery-questions";
import { discoveryCopy, DISCOVERY_UPDATED, localized as l } from "@/lib/product-discovery";
import { projectRequestCopy } from "../project-request-copy";
import { ProjectRequest } from "../project-request";
import { simpleCopy } from "../simple-ui";
import { AVAILABLE_PROJECT_IDS, PROJECTS, isMonitorProject, projectPath } from "@/lib/projects";
import { MonitoringViews, monitorViewCopy } from "../monitor-views";
import { fleetCopy } from "../fleet-copy";
import { localizeValue } from "@/components/site/localization";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, LogIn, Menu } from "lucide-react";
import { useRouterState } from "@tanstack/react-router";
import { persistLocale, swapLocalePath, LOCALES, LANGUAGE_TAG, LANGUAGE_NAME } from "@/lib/site";
import { useAuth } from "@/hooks/use-auth";
import { useBilling } from "@/hooks/use-billing";
import { AccountAvatar, AccountMenu } from "./account-menu";
import {
  articleClusterMeta,
  articleDates,
  articleProjects,
  getArticle,
  relatedArticles,
  type Article,
} from "./articles";
import { content } from "./content";
import { useLocale, type Locale } from "./locale";
import { ArticleBlocks } from "./rich-text";
import { ProjectSwitch, ProjectCards } from "../projects";
import { projectsCopy } from "../projects-copy";
import { learningCopy } from "./guide-copy";
import { ProjectLearning } from "./project-learning";

export type { Page } from "./seo";
export { seo } from "./seo";

const diagnosticLookupCopy: Record<
  Locale,
  { eyebrow: string; title: string; description: string; scope: string }
> = {
  zh: {
    eyebrow: "马上查一下",
    title: "把 Miner ID 粘进来，看看现在是什么情况",
    description: "看看设备是在排队、训练，还是需要处理。不需要钱包、私钥或助记词。",
    scope: "每项数据都会标出更新时间，旧数据不会冒充刚刚更新。",
  },
  "zh-TW": {
    eyebrow: "馬上查一下",
    title: "把 Miner ID 貼進來，看看現在是什麼情況",
    description: "看看裝置是在排隊、訓練，還是需要處理。不需要錢包、私鑰或助記詞。",
    scope: "每項資料都會標出更新時間，舊資料不會冒充剛剛更新。",
  },
  en: {
    eyebrow: "Check it now",
    title: "Paste your Miner ID and see what is happening",
    description:
      "See whether the device is queued, training or needs attention. No wallet, private key or seed phrase is needed.",
    scope: "Every figure shows when it was updated, so old data does not look fresh.",
  },
  ko: {
    eyebrow: "바로 확인하기",
    title: "Miner ID를 붙여 넣고 지금 상태를 확인하세요",
    description:
      "기기가 대기 중인지, 학습 중인지, 확인이 필요한지 바로 보여 드립니다. 지갑, 개인키나 시드는 필요하지 않습니다.",
    scope: "모든 데이터에 갱신 시각이 표시되어 오래된 값이 방금 받은 것처럼 보이지 않습니다.",
  },
  ja: {
    eyebrow: "すぐ確認",
    title: "Miner IDを貼り付けて、今の状態を見てみましょう",
    description:
      "端末が待機中、学習中、対応が必要なのかをすぐ確認できます。ウォレット、秘密鍵、シードは不要です。",
    scope: "各データの更新時刻を表示し、古い情報を最新のように見せません。",
  },
};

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
  const copy = content[locale];
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const projectId =
    pathname.match(/\/projects\/([^/]+)/)?.[1] ??
    getArticle(pathname.match(/\/learn\/([^/]+)/)?.[1] ?? "")?.project;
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
    [`/${locale}/faq`, copy.nav[1]],
    [`/${locale}/downloads`, localizeValue(en ? "Downloads" : "工具下载", locale)],
    [`/${locale}/blog`, localizeValue(en ? "Blog" : "博客", locale)],
    [`/${locale}/privacy`, copy.nav[3]],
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
          !pathname.endsWith("/projects") && <ProjectSwitch />}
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
  const copy = content[locale];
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
          <a href={`/${locale}/network`}>{copy.nav[5]}</a>
          <a href={`/${locale}/learn`}>{copy.nav[2]}</a>
          <a href={`/${locale}/blog`}>{localizeValue(en ? "Blog" : "博客", locale)}</a>
          <a href={`/${locale}/downloads`}>
            {localizeValue(en ? "Downloads" : "工具下载", locale)}
          </a>
          <a href={`/${locale}/privacy`}>{copy.nav[3]}</a>
          <a href="https://github.com/molimao/iota" rel="noreferrer" target="_blank">
            GitHub
          </a>
          <ProjectRequest />
        </div>
      </footer>
    </>
  );
}

/**
 * Public lookup is separate from saving a device to the user's fleet.
 */
const landingWorkspace = {
  eyebrow: l([
    "跨项目设备监控",
    "跨專案裝置監控",
    "MULTI-PROJECT DEVICE MONITORING",
    "멀티 프로젝트 기기 모니터링",
    "複数プロジェクトの端末監視",
  ]),
  title: l([
    "一处查看所有设备\n训练、挖矿和收益",
    "一處查看所有裝置\n訓練、挖礦和收益",
    "All your devices in one place\nTraining, mining and rewards",
    "한곳에서 모든 기기 확인\n학습, 채굴, 수익",
    "すべての端末を一か所で確認\n学習・採掘・報酬",
  ]),
  intro: l([
    "查看哪台设备掉队、矿工有没有接上，以及各项目赚了多少。",
    "查看哪台裝置掉隊、礦工是否接上，以及各專案賺了多少。",
    "See which devices dropped out, whether mining picked up, and what each project earned.",
    "어느 기기의 작업이 중단됐는지, 채굴이 시작됐는지, 프로젝트별 수익을 확인하세요.",
    "端末の離脱、採掘の開始、プロジェクトごとの報酬を確認できます。",
  ]),
};

const projectShortcuts = {
  bnt: l([
    "查 BNT 算力",
    "查 BNT 算力",
    "Check BNT hashrate",
    "BNT 해시레이트 조회",
    "BNTのハッシュレートを見る",
  ]),
  prl: l([
    "查 PRL 矿池收益",
    "查 PRL 礦池收益",
    "Check PRL pool earnings",
    "PRL 풀 수익 조회",
    "PRLのプール収益を見る",
  ]),
  xds: l([
    "查 XDS 出块",
    "查 XDS 出塊",
    "Check XDS blocks",
    "XDS 블록 조회",
    "XDSのブロックを見る",
  ]),
};

export function Landing() {
  const { locale, en } = useLocale();
  const copy = content[locale];
  const [lead, accent] = landingWorkspace.title[locale].split("\n");
  return (
    <div className="landing-v2">
      <section className="opening">
        <div className="opening-copy">
          <div className="opening-label">
            <span />
            {landingWorkspace.eyebrow[locale]}
          </div>
          <h1>
            <span>{lead}</span>
            <em>{accent}</em>
          </h1>
          <p>{landingWorkspace.intro[locale]}</p>
          <IotaPublicLookupForm />
          <div className="opening-actions">
            <a className="text-link" href={`/${locale}/learn/find-miner-id`}>
              {copy.secondary}
              <ArrowRight size={16} />
            </a>
            <a className="text-link" href={`/${locale}/devices`}>
              {onboardingCopy.devices[locale]}
              <ArrowRight size={16} />
            </a>
          </div>
          <div className="landing-project-shortcuts">
            {(["bnt", "prl", "xds"] as const).map((project) => (
              <a key={project} href={projectPath(locale, project)}>
                {projectShortcuts[project][locale]}
              </a>
            ))}
          </div>
        </div>
        <MonitoringExample />
      </section>
      <section className="landing-projects">
        <div className="project-section-head">
          <h2>{projectsCopy[locale].other}</h2>
          <a className="text-link" href={`/${locale}/projects`}>
            {projectsCopy[locale].back}
            <ArrowRight size={15} />
          </a>
        </div>
        <ProjectCards compact />
      </section>
      <DiscoveryQuestions answers />
      <div className="simple-home-links">
        <a href={`/${locale}/learn`}>
          {simpleCopy(locale).help}
          <ArrowUpRight size={16} />
        </a>
        <a href={`/${locale}/downloads`}>
          {localizeValue(en ? "Downloads" : "工具下载", locale)}
          <ArrowUpRight size={16} />
        </a>
        <a href={`/${locale}/blog`}>
          {localizeValue(en ? "Blog" : "博客", locale)}
          <ArrowUpRight size={16} />
        </a>
      </div>
    </div>
  );
}

export function ArticlePage({ page }: { page: "guide" | "faq" | "privacy" }) {
  const { locale, en } = useLocale();
  const copy = content[locale];
  const title =
    page === "guide" ? copy.guideTitle : page === "faq" ? copy.faqTitle : copy.privacyTitle;
  const intro =
    page === "guide" ? copy.guideIntro : page === "faq" ? copy.faqIntro : copy.privacyIntro;
  const rows = page === "guide" ? copy.steps : page === "faq" ? copy.faq : copy.privacy;
  return (
    <article className="article-page">
      <a className="back-link" href={`/${locale}`}>
        ← {localizeValue(en ? "Home" : "首页", locale)}
      </a>
      <span className="eyebrow">IOTA WATCH / {page.toUpperCase()}</span>
      <h1>{title}</h1>
      <p className="article-lead">{intro}</p>
      <div className="article-sections">
        {rows.map(([heading, body], i) => (
          <section key={heading}>
            <span className="article-number">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2>{heading}</h2>
              <p>{body}</p>
            </div>
          </section>
        ))}
      </div>
      {page === "guide" && (
        <aside className="article-tip">
          <h2>{localizeValue(en ? "Before you start" : "使用前须知", locale)}</h2>
          <p>{iotaPublicFacts.agent[locale]}</p>
          <a href={`/${locale}/learn/find-miner-id`}>
            {localizeValue(en ? "Miner ID steps" : "Miner ID 步骤", locale)} →
          </a>
        </aside>
      )}
      {page === "privacy" && (
        <section className="article-tip">
          <h2>{projectsCopy[locale].projects}</h2>
          <p>{projectsCopy[locale].privacyData}</p>
          <h3>{analyticsPrivacy[locale][0]}</h3>
          <p>{analyticsPrivacy[locale][1]}</p>
          <h3>{adLabels[locale][0]}</h3>
          <p>{adPrivacy[locale]}</p>
          <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noreferrer">
            Google · {adLabels[locale][0]} ↗
          </a>
          <p>{projectRequestCopy(locale).privacy}</p>
          <h3>{reportCopy.title[locale]}</h3>
          <p>{reportCopy.privacy[locale]}</p>
          <h3>
            {proCopy.trends[locale]} · {proCopy.more[locale]}
          </h3>
          <p>{proCopy.privacy[locale]}</p>
          <h2>{agentCopy.title[locale]}</h2>
          <p>{agentCopy.privacy[locale]}</p>
          <h2>{logCopy.title[locale]}</h2>
          <p>{logCopy.privacy[locale]}</p>
          <p>{proCopy.alertsNote[locale]}</p>
          <p>{proCopy.monthlyNote[locale]}</p>
          <p>
            {
              {
                zh: "连接 io.net 或 Vast.ai 时，凭据会加密保存并仅用于读取对应平台的数据，最长有效期为 7 天。断开连接会删除本站保存的凭据；你也可以在原平台撤销授权。",
                en: "When you connect io.net or Vast.ai, credentials are encrypted and used only to read data from that platform, for up to 7 days. Disconnecting deletes the credentials stored here; you can also revoke access on the original platform.",
                "zh-TW":
                  "連接 io.net 或 Vast.ai 時，憑證會加密儲存，僅用於讀取對應平台的資料，最長有效期為 7 天。中斷連接會刪除本站儲存的憑證；你也可以在原平台撤銷授權。",
                ko: "io.net 또는 Vast.ai 연결 시 인증 정보는 암호화되어 최대 7일 동안 해당 플랫폼의 데이터 조회에만 사용됩니다. 연결을 해제하면 이 사이트에 저장된 인증 정보가 삭제됩니다. 원래 플랫폼에서도 접근 권한을 취소할 수 있습니다.",
                ja: "io.net または Vast.ai の接続情報は暗号化され、最大7日間、対象プラットフォームのデータ取得にのみ使用されます。接続を解除すると当サイトの接続情報は削除されます。元のプラットフォームでもアクセスを取り消せます。",
              }[locale]
            }
          </p>
        </section>
      )}
      {page === "faq" && <ProjectLearning />}
      <p className="article-updated">
        {page === "privacy" || page === "faq" ? (
          <time dateTime={page === "faq" ? DISCOVERY_UPDATED : "2026-10-17"}>
            {page === "faq" ? DISCOVERY_UPDATED : "2026-10-17"}
          </time>
        ) : (
          copy.updated
        )}
      </p>
      <a className="site-button" href={`/${locale}/${page === "faq" ? "projects" : "app"}`}>
        {page === "faq" ? projectsCopy[locale].projects : copy.cta}
        <ArrowUpRight size={18} />
      </a>
    </article>
  );
}

function LearnGrid({
  locale,
  allProjects = false,
  project = "",
}: {
  locale: Locale;
  allProjects?: boolean;
  project?: string;
}) {
  return (
    <div className="learn-clusters">
      {(Object.keys(articleClusterMeta) as Array<keyof typeof articleClusterMeta>).map(
        (cluster) => {
          if (!allProjects && (cluster === "xid" || cluster === "quantus" || cluster === "compare"))
            return null;
          const meta = articleClusterMeta[cluster];
          if (!meta) return null;
          const slugs = meta.slugs.filter(
            (slug) => !project || getArticle(slug)?.project === project,
          );
          if (!slugs.length) return null;
          return (
            <section key={cluster} id={cluster} className="learn-cluster">
              <h2 className="learn-cluster-title">{meta.title[locale]}</h2>
              <div className="learn-grid">
                {slugs.map((slug) => {
                  const article = getArticle(slug);
                  if (!article) return null;
                  return (
                    <a key={article.slug} href={`/${locale}/learn/${article.slug}`}>
                      <span>{article.topic[locale]}</span>
                      <h3>
                        {article.title[locale]}
                        <ArrowUpRight size={18} />
                      </h3>
                      <p>{article.description[locale]}</p>
                    </a>
                  );
                })}
              </div>
            </section>
          );
        },
      )}
    </div>
  );
}

export function LearnIndex() {
  const { locale, en } = useLocale();
  const [project, setProject] = useState("");
  const filterCopy = {
    zh: ["按项目查找教程", "全部项目"],
    "zh-TW": ["按專案尋找教學", "全部專案"],
    en: ["Find guides by project", "All projects"],
    ko: ["프로젝트별 가이드 찾기", "모든 프로젝트"],
    ja: ["プロジェクトからガイドを探す", "すべてのプロジェクト"],
  }[locale];
  return (
    <article className="article-page learn-page">
      <a className="back-link" href={`/${locale}`}>
        ← {localizeValue(en ? "Home" : "首页", locale)}
      </a>
      <span className="eyebrow">{localizeValue(en ? "HELP" : "使用说明", locale)}</span>
      <h1>{discoveryCopy.guidesTitle[locale]}</h1>
      <p className="article-lead">{discoveryCopy.guideIntro[locale]}</p>
      <div className="guide-problem-links">
        {[
          "device-not-found",
          "what-refresh-interrupted-means",
          "noid-monitor-guide",
          "acurast-monitor-guide",
        ].map((slug) => {
          const guide = getArticle(slug);
          return guide ? (
            <a key={slug} href={`/${locale}/learn/${slug}`}>
              {guide.title[locale]} <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          ) : null;
        })}
      </div>
      <label className="guide-project-filter">
        <span>{filterCopy[0]}</span>
        <select value={project} onChange={(event) => setProject(event.target.value)}>
          <option value="">{filterCopy[1]}</option>
          {AVAILABLE_PROJECT_IDS.map((id) => (
            <option key={id} value={id}>
              {PROJECTS[id].name}
            </option>
          ))}
        </select>
      </label>
      <nav className="guide-jump-links" aria-label={learningCopy[locale].title}>
        {Object.entries(articleClusterMeta).map(([id, group]) => {
          if (!group) return null;
          if (project && !group.slugs.some((slug) => getArticle(slug)?.project === project)) {
            return null;
          }
          return (
            <a key={id} href={`#${id}`}>
              {group.title[locale]}
            </a>
          );
        })}
      </nav>
      <LearnGrid locale={locale} allProjects project={project} />
      <p className="article-updated">
        <a href={`/${locale}/blog`}>
          {localizeValue(
            en
              ? "For practical workflows and troubleshooting, browse the blog."
              : "实际使用流程与问题排查，也可查看博客文章。",
            locale,
          )}
        </a>
      </p>
    </article>
  );
}

export function LearnArticle({ slug, article }: { slug: string; article?: Article | null }) {
  const resolved = article === undefined ? getArticle(slug) : article;
  return resolved ? (
    <ArticleView article={resolved} section="learn" related={relatedArticles(slug)} />
  ) : null;
}

export function ArticleView({
  article,
  section,
  related,
}: {
  article: Article;
  section: "learn" | "blog";
  related: Article[];
}) {
  const { locale, en } = useLocale();
  const dates = articleDates(article, locale);
  const guideCopy = learningCopy[locale];
  const lookupCopy = diagnosticLookupCopy[locale];
  const project = article.project ?? "iota";
  const projectAction =
    project === "all"
      ? guideCopy.compare
      : project === "iota"
        ? onboardingCopy.lookup[locale]
        : project === "bnt" || project === "prl" || project === "xds"
          ? projectShortcuts[project][locale]
          : `${guideCopy.open} · ${PROJECTS[project].name}`;
  const sections = article.body[locale].flatMap((block, i) =>
    block.startsWith("## ") ? [{ title: block.slice(3), id: `section-${i}` }] : [],
  );
  return (
    <article className="article-page learn-article" data-project={article.project ?? "iota"}>
      <a className="back-link" href={`/${locale}/${section}`}>
        ←{" "}
        {section === "blog"
          ? localizeValue(en ? "All posts" : "全部文章", locale)
          : localizeValue(en ? "All guides" : "全部说明", locale)}
      </a>
      <span className="eyebrow">IOTA WATCH / {article.topic[locale].toUpperCase()}</span>
      <h1>{article.title[locale]}</h1>
      <p className="article-lead">{article.summary?.[locale] ?? article.description[locale]}</p>
      {article.lookup === "iota" && (
        <section id="diagnostic-lookup" className="article-lookup-tool">
          <span className="eyebrow">{lookupCopy.eyebrow}</span>
          <h2>{lookupCopy.title}</h2>
          <p>{lookupCopy.description}</p>
          <IotaPublicLookupForm />
          <small>{lookupCopy.scope}</small>
        </section>
      )}
      {article.decision && (
        <section className="article-decision" aria-label={article.decision.title[locale]}>
          <h2>{article.decision.title[locale]}</h2>
          <ArticleBlocks blocks={[article.decision.action[locale]]} locale={locale} />
        </section>
      )}
      <div className="article-primary-action">
        <a
          className="site-button"
          href={
            article.project === "all"
              ? `/${locale}/projects`
              : projectPath(locale, article.project ?? "iota")
          }
        >
          {projectAction} <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
      <div className="article-meta">
        <p className="article-scope">
          {evidenceLabels.scope[locale]} ·{" "}
          {articleProjects(article)
            .map((id) => PROJECTS[id].name)
            .join(" · ")}
        </p>
        <p className="article-updated article-byline">
          IOTA Watch · {localizeValue(en ? "Published" : "发布", locale)}{" "}
          <time dateTime={dates.published}>{dates.published}</time>
          {dates.modified !== dates.published && (
            <>
              {" "}
              · {localizeValue(en ? "Updated" : "更新", locale)}{" "}
              <time dateTime={dates.modified}>{dates.modified}</time>
            </>
          )}
        </p>
        <a className="article-text-version" href={`/${locale}/${section}/${article.slug}.md`}>
          {localizeValue(en ? "Plain text version" : "纯文本版本", locale)}
        </a>
      </div>
      {article.comparison && (
        <div
          className="article-comparison"
          role="region"
          aria-label={article.comparisonTitle?.[locale] ?? guideCopy.compare}
          tabIndex={0}
        >
          <table>
            <caption>{article.comparisonTitle?.[locale] ?? guideCopy.compare}</caption>
            <thead>
              <tr>
                {article.comparison[locale].headers.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {article.comparison[locale].rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) =>
                    i === 0 ? (
                      <th key={i} scope="row">
                        {cell}
                      </th>
                    ) : (
                      <td key={i}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {article.slug === "iota-queue-and-zero-throughput" && <GuideNetworkCapacity />}
      <div className="article-reading-layout">
        <div className="article-navigation">
          <nav
            className="article-toc article-desktop-toc"
            aria-label={localizeValue(en ? "On this page" : "本文目录", locale)}
          >
            <h2>{localizeValue(en ? "On this page" : "本文目录", locale)}</h2>
            <ul>
              {article.lookup === "iota" && (
                <li>
                  <a href="#diagnostic-lookup">{lookupCopy.eyebrow}</a>
                </li>
              )}
              {sections.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.title}</a>
                </li>
              ))}
              {article.evidence && (
                <li>
                  <a href="#observed-example">{evidenceLabels.heading[locale]}</a>
                </li>
              )}
              {article.questions && (
                <li>
                  <a href="#questions">{guideCopy.questions}</a>
                </li>
              )}
              {article.sources && (
                <li>
                  <a href="#article-sources">{guideCopy.sourceLinks}</a>
                </li>
              )}
            </ul>
          </nav>
          <details className="article-mobile-toc">
            <summary>{localizeValue(en ? "On this page" : "本文目录", locale)}</summary>
            <ul>
              {article.lookup === "iota" && (
                <li>
                  <a href="#diagnostic-lookup">{lookupCopy.eyebrow}</a>
                </li>
              )}
              {sections.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.title}</a>
                </li>
              ))}
              {article.evidence && (
                <li>
                  <a href="#observed-example">{evidenceLabels.heading[locale]}</a>
                </li>
              )}
              {article.questions && (
                <li>
                  <a href="#questions">{guideCopy.questions}</a>
                </li>
              )}
              {article.sources && (
                <li>
                  <a href="#article-sources">{guideCopy.sourceLinks}</a>
                </li>
              )}
            </ul>
          </details>
        </div>
        <div className="article-reading-content">
          <div className="learn-body">
            <ArticleBlocks blocks={article.body[locale]} locale={locale} />
          </div>
          {article.evidence && (
            <section id="observed-example" className="article-evidence">
              <h2>{evidenceLabels.heading[locale]}</h2>
              <p>{article.evidence.method[locale]}</p>
              <figure>
                <a href={article.evidence.image} target="_blank" rel="noreferrer">
                  <img
                    src={article.evidence.image}
                    alt={article.evidence.caption[locale]}
                    loading="lazy"
                    width="1280"
                    height="720"
                  />
                </a>
                <figcaption>
                  {article.evidence.caption[locale]} ·{" "}
                  <time dateTime={article.evidence.capturedAt}>{article.evidence.capturedAt}</time>
                </figcaption>
              </figure>
              <div
                className="article-comparison"
                role="region"
                aria-label={article.evidence.caption[locale]}
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      {article.evidence.headers[locale].map((h) => (
                        <th key={h} scope="col">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {article.evidence.rows[locale].map((row) => (
                      <tr key={row[0]}>
                        {row.map((v, i) =>
                          i === 0 ? (
                            <th scope="row" key={i}>
                              {v}
                            </th>
                          ) : (
                            <td key={i}>{v}</td>
                          ),
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>{article.evidence.result[locale]}</p>
              <a className="text-link" href={article.evidence.source}>
                {evidenceLabels.excerpt[locale]}
              </a>
            </section>
          )}
          {article.questions && (
            <section id="questions" className="article-questions">
              <h2>{guideCopy.questions}</h2>
              {article.questions[locale].map((q) => (
                <details key={q.question}>
                  <summary>
                    <h3>{q.question}</h3>
                  </summary>
                  <p>{q.answer}</p>
                </details>
              ))}
            </section>
          )}
          {article.sources && (
            <aside id="article-sources" className="article-sources">
              <h2>{localizeValue(en ? "Sources" : "资料来源", locale)}</h2>
              <p>
                {article.project
                  ? guideCopy.sources
                  : localizeValue(
                      en
                        ? "Official project links are listed below."
                        : "下列链接来自项目官方资料。",
                      locale,
                    )}
              </p>
              <ul>
                {article.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.name}
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      </div>
      <aside className="related-notes">
        <h2>{localizeValue(en ? "Related" : "相关说明", locale)}</h2>
        <div>
          {related.map((item) => (
            <a key={item.slug} href={`/${locale}/${section}/${item.slug}`}>
              {item.title[locale]}
            </a>
          ))}
        </div>
      </aside>
      <a
        className="site-button"
        href={
          article.project === "all"
            ? `/${locale}/projects`
            : projectPath(locale, article.project ?? "iota")
        }
      >
        {article.project ? guideCopy.open : content[locale].cta}
        <ArrowUpRight size={18} />
      </a>
    </article>
  );
}

export function AccountPage() {
  const { locale, en } = useLocale();
  const auth = useAuth();
  const billing = useBilling(auth.userId, auth.ready),
    membershipCopy = fleetCopy(locale);
  const label = auth.name || auth.email || localizeValue(en ? "Account" : "账号", locale);
  return (
    <article className="article-page account-page">
      <a className="back-link" href={auth.userId ? `/${locale}/app` : `/${locale}`}>
        ←{" "}
        {auth.userId
          ? localizeValue(en ? "My devices" : "我的设备", locale)
          : localizeValue(en ? "Home" : "首页", locale)}
      </a>
      <span className="eyebrow">IOTA WATCH / ACCOUNT</span>
      <h1>{localizeValue(en ? "Account" : "账号", locale)}</h1>
      {auth.userId ? (
        <>
          <div className="account-card">
            <AccountAvatar name={label} avatarUrl={auth.avatarUrl} size={56} />
            <div>
              <b>{auth.name || localizeValue(en ? "Signed in" : "已登录", locale)}</b>
              {auth.email ? <p>{auth.email}</p> : null}
              <span>
                {localizeValue(en ? "Signed in with Google" : "已用 Google 登录", locale)}
              </span>
            </div>
          </div>
          <section className="account-membership-card">
            <div>
              <span className="account-pro-badge">
                {billing.data ? (billing.data.plan === "pro" ? "PRO" : "FREE") : "…"}
              </span>
              <h2>
                {billing.data
                  ? billing.data.plan === "pro"
                    ? membershipCopy.memberActive
                    : membershipCopy.free
                  : billing.isError
                    ? membershipCopy.unavailable
                    : membershipCopy.checking}
              </h2>
              <p>
                {billing.data?.plan === "pro"
                  ? membershipCopy.memberIntro
                  : membershipCopy.sameFeatures}
              </p>
            </div>
            <a className="site-button small" href={`/${locale}/devices?view=membership`}>
              {billing.data?.plan === "pro" ? membershipCopy.membership : membershipCopy.plans} →
            </a>
          </section>
          <div className="account-facts">
            <section>
              <h2>{localizeValue(en ? "Device list" : "设备清单", locale)}</h2>
              <p>
                {localizeValue(
                  en
                    ? "Free: 3 devices per project. Pro: 100 per project. The device overview has no separate device limit."
                    : "免费：每个项目 3 台。Pro：每个项目 100 台。设备总览无额外总数限制。",
                  locale,
                )}
              </p>
              <a className="site-button small" href={`/${locale}/app`}>
                {localizeValue(en ? "Open my devices" : "打开我的设备", locale)}
              </a>
            </section>
            <section>
              <h2>{localizeValue(en ? "Account purpose" : "账号用途", locale)}</h2>
              <p>
                {localizeValue(
                  en
                    ? "Google sign-in binds the public Miner ID list so it can be opened on another device. IOTA Watch does not ask for a password, private key, or seed phrase."
                    : "Google 登录用于将公开 Miner ID 清单绑定到账号，以便在其他设备查看。IOTA Watch 不要求密码、私钥或助记词。",
                  locale,
                )}
              </p>
              <a href={`/${locale}/learn/google-account-device-list`}>
                {localizeValue(en ? "Device list sync" : "设备清单同步", locale)} →
              </a>
            </section>
          </div>
          <button type="button" className="account-signout" onClick={() => void auth.signOut()}>
            {localizeValue(en ? "Sign out" : "退出登录", locale)}
          </button>
        </>
      ) : (
        <>
          <p className="article-lead">
            {localizeValue(
              en
                ? "Sign in to sync devices across browsers. Free: 3 devices per project. Pro: 100 per project."
                : "登录后可跨浏览器同步设备。免费每个项目 3 台，Pro 每个项目 100 台。",
              locale,
            )}
          </p>
          <button
            type="button"
            className="site-button"
            onClick={() => void auth.signInWithGoogle()}
            disabled={auth.signingIn}
          >
            <LogIn size={16} />
            {auth.signingIn
              ? localizeValue(en ? "Signing in" : "正在登录", locale)
              : localizeValue(en ? "Sign in with Google" : "用 Google 登录", locale)}
          </button>
        </>
      )}
    </article>
  );
}
