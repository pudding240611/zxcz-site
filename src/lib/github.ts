export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ContributionCalendar {
  username: string;
  total: number;
  weeks: Array<Array<ContributionDay | null>>;
  months: Array<{ label: string; weekIndex: number }>;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const cache = new Map<string, Promise<ContributionCalendar>>();

function buildWeeks(days: ContributionDay[]): {
  weeks: Array<Array<ContributionDay | null>>;
  months: Array<{ label: string; weekIndex: number }>;
} {
  if (days.length === 0) {
    return { weeks: [], months: [] };
  }
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks: Array<Array<ContributionDay | null>> = [];
  let currentWeek: Array<ContributionDay | null> = Array(7).fill(null);

  const firstDow = new Date(`${sorted[0].date}T00:00:00Z`).getUTCDay();
  for (let i = 0; i < firstDow; i++) {
    currentWeek[i] = null;
  }

  for (const day of sorted) {
    const dow = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (dow === 0 && currentWeek.some((cell) => cell !== null)) {
      weeks.push(currentWeek);
      currentWeek = Array(7).fill(null);
    }
    currentWeek[dow] = day;
  }
  if (currentWeek.some((cell) => cell !== null)) {
    weeks.push(currentWeek);
  }

  const months: Array<{ label: string; weekIndex: number }> = [];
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
            months[months.length - 1] = { label: MONTH_NAMES[month], weekIndex };
          }
        } else {
          months.push({ label: MONTH_NAMES[month], weekIndex });
        }
      }
      lastMonth = month;
    }
  });

  return { weeks, months };
}

function buildFallbackDays(): ContributionDay[] {
  const days: ContributionDay[] = [];
  const today = new Date();
  for (let offset = 364; offset >= 0; offset--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    days.push({
      date: d.toISOString().slice(0, 10),
      count: 0,
      level: 0,
    });
  }
  return days;
}

async function fetchFromContributionsApi(username: string): Promise<ContributionCalendar | null> {
  try {
    const res = await fetch(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      total?: { lastYear?: number };
      contributions?: Array<{ date: string; count: number; level: number }>;
    };
    if (!Array.isArray(data.contributions) || data.contributions.length === 0) {
      return null;
    }
    const days: ContributionDay[] = data.contributions.map((d) => ({
      date: d.date,
      count: Number(d.count) || 0,
      level: Math.min(4, Math.max(0, Number(d.level) || 0)) as 0 | 1 | 2 | 3 | 4,
    }));
    const { weeks, months } = buildWeeks(days);
    const total =
      typeof data.total?.lastYear === "number"
        ? data.total.lastYear
        : days.reduce((acc, d) => acc + d.count, 0);
    return { username, total, weeks, months };
  } catch {
    return null;
  }
}

async function fetchFromGitHubHtml(username: string): Promise<ContributionCalendar | null> {
  try {
    const res = await fetch(
      `https://github.com/users/${encodeURIComponent(username)}/contributions`,
      {
        headers: { "User-Agent": "zxcz-site-builder" },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) return null;
    const html = await res.text();
    const days: ContributionDay[] = [];
    const regex = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="([0-4])"/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const level = Number(match[2]) as 0 | 1 | 2 | 3 | 4;
      days.push({
        date: match[1],
        count: level,
        level,
      });
    }
    if (days.length === 0) return null;
    const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
    const total = totalMatch
      ? Number(totalMatch[1].replace(/,/g, ""))
      : days.filter((d) => d.level > 0).length;
    const { weeks, months } = buildWeeks(days);
    return { username, total, weeks, months };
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

export function parseGitHubRepoUrl(url?: string): { owner: string; repo: string } | null {
  if (!url) return null;
  const match = url.match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  if (!match) return null;
  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/i, ""),
  };
}

export function getGitHubRepoMeta(repoURL?: string): Promise<GitHubRepoMeta | null> {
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
          if (!relJson.draft && !relJson.prerelease && typeof relJson.tag_name === "string") {
            latestRelease = relJson.tag_name;
          }
        }
      } catch {
        latestRelease = null;
      }

      return {
        owner: parsed.owner,
        repo: parsed.repo,
        stars: Number(repoJson.stargazers_count) || 0,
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

export function getGitHubContributions(username = "pudding240611"): Promise<ContributionCalendar> {
  const existing = cache.get(username);
  if (existing) return existing;

  const task = (async () => {
    const fromApi = await fetchFromContributionsApi(username);
    if (fromApi) return fromApi;

    const fromHtml = await fetchFromGitHubHtml(username);
    if (fromHtml) return fromHtml;

    const fallback = buildFallbackDays();
    const { weeks, months } = buildWeeks(fallback);
    return { username, total: 0, weeks, months };
  })();

  cache.set(username, task);
  return task;
}
