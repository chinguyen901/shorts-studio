# Model routing for this skill
- Plan first: for any task that changes engine code (engine/src, scripts, dashboard) or spans several steps, start in plan mode (Opus), then execute (Sonnet).
- Run a single build.py command or a one-line spec edit yourself (starting a subagent costs more than doing it). Run full renders in the background.
- Delegate to the `quick-ops` subagent (Haiku) only for longer mechanical work: several renders, batch renames, digging through long logs.
- Story videos (If One Day, In City) are written and directed on Opus by the role in references/director.md: in this session when it runs Opus, else through the `director` subagent.
- Delegate to the `video-editor` subagent (Sonnet) for: applying small review feedback to a video project and re-rendering it.
- Subagents start with no context: always pass the full project path, the exact request and the feedback text.
- Do engine/skill changes yourself (main session), never in a subagent.
- When a subagent reports a missing engine feature, implement it in the main session, then hand back to `video-editor`.
- Keep image checks small: at most 8 stills per review round.