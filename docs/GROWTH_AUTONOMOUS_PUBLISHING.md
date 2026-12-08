# Autonomous Growth publishing

Scope: iaempleado.com only, one genuinely new bilingual article per Madrid day. No edits to existing owners or Search Console optimization. ChatGPT scheduling is retired. Ubuntu GitHub-hosted runner, consistent with existing CI.

Activation in repository Settings > Secrets and variables > Actions:
- Secret OPENAI_API_KEY: project-restricted API key with owner-approved budget/rate limits. ChatGPT subscription does not include API usage.
- Variable GROWTH_MODEL: available Responses API model with web search and sufficient output length.
- Secret GROWTH_GITHUB_TOKEN: repository-scoped GitHub App installation token or fine-grained PAT with Contents/Pull requests read/write and Actions read. Use a short-lived credential where possible. Separate token triggers normal CI and deployment events.
- Variable GROWTH_PUBLISH_ENABLED=true only after owner configures credentials and approves usage.

Schedule: 13:15 UTC daily (14:15 winter, 15:15 summer Madrid); manual dispatch on main. PR runs self-test without API access. Each enabled run researches public search results, creates one isolated JSON article, validates contract, typecheck and build, opens a PR, waits for exact Growth CI, merges without bypass, then verifies production. Unresolved auto-PRs block further generation pending resolution. Duplicate dates block new generation. Failed checks fail the workflow, never claim publication. Citation URLs are stored as editorial evidence; web research is qualitative, not search-volume measurement. Review early runs for semantic overlap and factual quality. No new spend or credentials created by this change.

Independent watchdog PR #220 still needs integration and production certification. The publisher does not replace Semrush or Search Console demand measurement. Production not certified until a real enabled run completes.
