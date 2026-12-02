export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionCalendar {
  username: string;
  total: number;
  source: "api" | "html" | "unavailable";
  fetchedAt: string;
  activeDays: number;
  weeks: Array<Array<ContributionDay | null>>;
  months: Array<{ monthIndex: number; weekIndex: number }>;
}

const cache = new Map<string, Promise<ContributionCalendar>>();

function buildWeeks(days: ContributionDay[]): {
  weeks: Array<Array<ContributionDay | null>>;
  months: Array<{ monthIndex: number; weekIndex: number }>;
} {
  if (days.length === 0) {
    return { weeks: [], months: [] };
  }
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks: Array<Array<ContributionDay | null>> = [];

  const dayMs = 86_400_000;
  const firstDate = new Date(`${sorted[0].date}T00:00:00Z`);
  const firstSunday = firstDate.valueOf() - firstDate.getUTCDay() * dayMs;
  for (const day of sorted) {
    const date = new Date(`${day.date}T00:00:00Z`);
    const weekIndex = Math.floor((date.valueOf() - firstSunday) / (7 * dayMs));
    while (weeks.length <= weekIndex) {
      weeks.push(Array(7).fill(null));
    }
    weeks[weekIndex][date.getUTCDay()] = day;
  }

  const months: Array<{ monthIndex: number; weekIndex: number }> = [];
  let lastMonth = -1;
  weeks.forEach((week, weekIndex) => {
    const firstDay = week.find((d): d is ContributionDay => d !== null);
    if (!firstDay) return;
    const month = new Date(`${firstDay.date}T00:00:00Z`).getUTCMonth();
    if (month !== lastMonth) {
      if (weekIndex < weeks.length - 1 || months.length === 0) {
        const prev = months[months.length - 1];
        if (prev && weekIndex - prev.weekIndex < 3) {
          if (prev.weekIndex === 0) {
            months[months.length - 1] = { monthIndex: month, weekIndex };
          }
        } else {
          months.push({ monthIndex: month, weekIndex });
        }
      }
      lastMonth = month;
    }
  });

  return { weeks, months };
}

function isCount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function isContributionDay(
  day: Partial<ContributionDay>,
): day is ContributionDay {
  if (typeof day.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day.date))
    return false;
  const date = new Date(`${day.date}T00:00:00Z`);
  return (
    Number.isFinite(date.valueOf()) &&
    date.toISOString().startsWith(day.date) &&
    isCount(day.count) &&
    isCount(day.level) &&
    day.level <= 4
  );
}

function calendarFromDays(
  username: string,
  source: ContributionCalendar["source"],
  days: ContributionDay[],
): ContributionCalendar {
  return {
    username,
    source,
    fetchedAt: new Date().toISOString().slice(0, 10),
    total: days.reduce((sum, { count }) => sum + count, 0),
    activeDays: days.filter(({ count }) => count > 0).length,
    ...buildWeeks(days),
  };
}

async function fetchFromContributionsApi(
  username: string,
): Promise<ContributionCalendar | null> {
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const { contributions } = (await res.json()) as {
      contributions?: Partial<ContributionDay>[];
    };
    if (
      !Array.isArray(contributions) ||
      !contributions.length ||
      !contributions.every(isContributionDay)
    ) {
      return null;
    }
    return calendarFromDays(username, "api", contributions);
  } catch {
    return null;
  }
}

async function fetchFromGitHubHtml(
  username: string,
): Promise<ContributionCalendar | null> {
  try {
    const res = await fetch(
      `https://github.com/users/${encodeURIComponent(username)}/contributions`,
      {
        headers: {
          "User-Agent": "zxcz-site-builder",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) return null;
    const html = await res.text();
    const counts = new Map<string, number>();

    for (const [, attributes, contents] of html.matchAll(
      /<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi,
    )) {
      const id = attributes.match(/\sfor="([^"]+)"/i)?.[1];
      const text = contents.replace(/<[^>]+>/g, "").trim();
      const countText = text.match(
        /^(No|\d{1,3}(?:,\d{3})+|\d+)\s+contributions?\b/i,
      )?.[1];
      if (!id || !countText) continue;
      const count = /^no$/i.test(countText)
        ? 0
        : Number(countText.replace(/,/g, ""));
      if (isCount(count)) counts.set(id, count);
    }

    const days: ContributionDay[] = [];
    for (const [cell] of html.matchAll(
      /<td\b[^>]*\sdata-date="[^"]+"[^>]*>/gi,
    )) {
      const date = cell.match(/\sdata-date="([^"]+)"/i)?.[1];
      const id = cell.match(/\sid="([^"]+)"/i)?.[1];
      const levelText = cell.match(/\sdata-level="([0-4])"/i)?.[1];
      const day = {
        date,
        count: id ? counts.get(id) : undefined,
        level:
          levelText === undefined
            ? undefined
            : (Number(levelText) as ContributionDay["level"]),
      };
      if (!isContributionDay(day)) return null;
      days.push(day);
    }
    return days.length ? calendarFromDays(username, "html", days) : null;
  } catch {
    return null;
  }
}

export interface GitHubRepoMeta {
  owner: string;
  repo: string;
  stars: number;
  language: string | null;
  latestRelease: string | null;
}

const repoCache = new Map<string, Promise<GitHubRepoMeta | null>>();

export function parseGitHubRepoUrl(
  url?: string,
): { owner: string; repo: string } | null {
  if (!url) return null;
  const match = url.match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (!match) return null;
  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/i, ""),
  };
}

export function getGitHubRepoMeta(
  repoURL?: string,
): Promise<GitHubRepoMeta | null> {
  const parsed = parseGitHubRepoUrl(repoURL);
  if (!parsed) return Promise.resolve(null);

  const key = `${parsed.owner}/${parsed.repo}`;
  const existing = repoCache.get(key);
  if (existing) return existing;

  const task = (async () => {
    const token = process.env.GITHUB_TOKEN;
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "zxcz-site-builder",
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const repoRes = await fetch(`https://api.github.com/repos/${key}`, {
        headers,
        signal: AbortSignal.timeout(8000),
      });
      if (!repoRes.ok) return null;
      const repoJson = (await repoRes.json()) as {
        stargazers_count?: number;
        language?: string | null;
      };

      let latestRelease: string | null = null;
      try {
        const relRes = await fetch(
          `https://api.github.com/repos/${key}/releases/latest`,
          {
            headers,
            signal: AbortSignal.timeout(6000),
          },
        );
        if (relRes.ok) {
          const relJson = (await relRes.json()) as {
            tag_name?: string;
            draft?: boolean;
            prerelease?: boolean;
          };
          if (
            !relJson.draft &&
            !relJson.prerelease &&
            typeof relJson.tag_name === "string"
          ) {
            latestRelease = relJson.tag_name;
          }
        }
      } catch {
        latestRelease = null;
      }

      return {
        owner: parsed.owner,
        repo: parsed.repo,
        stars: isCount(repoJson.stargazers_count)
          ? repoJson.stargazers_count
          : 0,
        language: repoJson.language ?? null,
        latestRelease,
      };
    } catch {
      return null;
    }
  })();

  repoCache.set(key, task);
  return task;
}

export function getGitHubContributions(
  username = "pudding240611",
): Promise<ContributionCalendar> {
  const existing = cache.get(username);
  if (existing) return existing;

  const task = (async () => {
    const fromApi = await fetchFromContributionsApi(username);
    if (fromApi) return fromApi;

    const fromHtml = await fetchFromGitHubHtml(username);
    if (fromHtml) return fromHtml;

    return calendarFromDays(username, "unavailable", []);
  })();

  cache.set(username, task);
  return task;
}
