# Editorial preparation in ChatGPT; delivery in GitHub Actions

Scope: iaempleado.com. ChatGPT researches real SEO opportunities (Semrush / Search Console where available), checks canonical ownership and competing search intents, writes and optimizes complete ES/EN content, and sends it to GitHub. GitHub never generates or rewrites editorial content and requires no OpenAI API key, model or paid generation. ChatGPT scheduled publishing remains paused.

## Editorial queue contract
- Prepare a separate non-draft same-repository PR targeting main for each Madrid calendar day, on branch content/ready-growth-YYYY-MM-DD.
- Exactly one new content/growth/daily/YYYY-MM-DD-<key>.articles.json or .landings.json file, containing exactly one bilingual record, with publishedAt and updatedAt matching the scheduled date. The key must match the filename. Follow the editorial policy, owner map, research evidence and word minimums. A ready branch is an explicit handoff for automated merge. Drafts are not published.
- Prepare multiple days in advance with individual PRs; GitHub selects only today's date. A missing, ambiguous or invalid PR fails visibly. Missed dates require rescheduling in ChatGPT; no silent backdating. Existing publication dates prevent a duplicate daily slot.
- Optimization of existing owners and opportunity research remain separate from new-content queue PRs; use the existing controlled SEO PR process, not this automatic publication path.

## Delivery
Daily 13:15 UTC (14:15 winter / 15:15 summer Madrid), or manual dispatch on main. The job checks exact successful Growth Content CI, verifies the same-repository PR and single-file scope, validates against the current main checkout, runs typecheck/build, merges with exact SHA and no bypass, then checks the exact release in Hostinger (ES/EN HTTP, text, canonical and sitemap hreflang). A changed main or PR head fails closed. The workflow does not claim Google indexing.

Uses the native scoped GitHub token by default. An optional existing repository-scoped GROWTH_GITHUB_TOKEN can be used if deployment integration requires normal push-triggered Actions; native token writes suppress most chained Actions triggers. No additional credential or model is required for editorial generation. Hostinger deployment and merge permissions must be certified by the first real queue run. No secrets provisioned. Independent watchdog PR #220 remains separate.
