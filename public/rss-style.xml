<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/"
  exclude-result-prefixes="atom dc">
  <xsl:output method="html" encoding="UTF-8" />
  <xsl:template match="/rss/channel">
    <xsl:variable name="zh" select="starts-with(language, 'zh')" />
    <html lang="{language}">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title><xsl:value-of select="title" /></title>
        <style>
          :root {
            color-scheme: light dark;
            --bg: #f8fafc; --card: #fff; --text: #18181b; --muted: #52525b;
            --line: #e4e4e7; --link: #0369a1; --accent: #e0f2fe;
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --bg: #09090b; --card: #18181b; --text: #fafafa; --muted: #a1a1aa;
              --line: #3f3f46; --link: #7dd3fc; --accent: #082f49;
            }
          }
          * { box-sizing: border-box; }
          body {
            margin: 0; background: var(--bg); color: var(--text);
            font: 1rem/1.6 system-ui, sans-serif;
          }
          main { margin: auto; max-width: 48rem; padding: clamp(1.25rem, 5vw, 3rem); }
          header { padding-bottom: 1.25rem; border-bottom: 1px solid var(--line); }
          h1 { margin: .6rem 0 0; font-size: clamp(1.8rem, 6vw, 2.5rem); line-height: 1.2; }
          h2 { margin: 0; font-size: 1.15rem; }
          p { margin: .5rem 0 0; color: var(--muted); }
          small { color: var(--muted); }
          a { color: var(--link); text-underline-offset: .2em; }
          a:focus-visible { outline: 2px solid var(--link); outline-offset: 3px; }
          article { margin-top: .85rem; border: 1px solid var(--line); border-radius: 1rem; padding: 1rem 1.25rem; background: var(--card); }
          .subscribe { display: inline-block; margin-top: 1rem; padding: .3rem .7rem; border-radius: .5rem; background: var(--accent); overflow-wrap: anywhere; }
        </style>
      </head>
      <body>
        <main>
          <header>
            <a href="{link}">
              <xsl:choose><xsl:when test="$zh">返回 zxcz.de</xsl:when><xsl:otherwise>Back to zxcz.de</xsl:otherwise></xsl:choose>
            </a>
            <h1><xsl:value-of select="title" /></h1>
            <p><xsl:value-of select="description" /></p>
            <a class="subscribe" href="{atom:link/@href}">
              <xsl:choose><xsl:when test="$zh">在阅读器中订阅此地址</xsl:when><xsl:otherwise>Subscribe to this URL in your feed reader</xsl:otherwise></xsl:choose>
            </a>
          </header>
          <xsl:for-each select="item">
            <article>
              <h2><a href="{link}"><xsl:value-of select="title" /></a></h2>
              <small><time datetime="{dc:date}"><xsl:value-of select="dc:date" /></time></small>
              <p><xsl:value-of select="description" /></p>
            </article>
          </xsl:for-each>
        </main>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
