# CLAUDE.md

## Code for human brains

People hold about four chunks in working memory. Write code for that limit.

1. Move complex conditionals into named variables.
2. Use early returns instead of nested ifs.
3. Prefer deep modules (simple interface, rich behavior) over many shallow ones. Do not add a layer whose name is harder to understand than its logic.
4. Prefer composition over deep inheritance.
5. A little duplication is better than coupling unrelated code.
6. Keep the flow linear. Do not split logic across many small functions when one function reads better.
7. Use a small, common part of the language and self-descriptive values, not mappings the reader must memorize.
8. Comments: see "Code comments" below.

## Code comments

Before adding a comment in code, ask yourself whether the code can still be understood without it. If yes, don't add the comment.

Examples where a comment is warranted:

- (a) Calling an external API in an unexpected way because of that API's contract — without the comment it might look like a bug.
- (b) A business decision, such as enum A behaving one way and enum B another — without the comment it would seem arbitrary to the reader.

## Documentation: plain English

Applies to every document in this repo (README, docs, notes, PR descriptions). The reader is a code reviewer.

1. Decide who the reader is before you write, and write for them.
2. Use plain, controlled English: short sentences, one meaning per word.
3. Use one term per concept. Do not switch between synonyms (for example "frontend" and "UI").
4. Avoid idioms and unexplained jargon. Explain an abbreviation on first use.
5. A PR description starts with the ticket link, then a summary of no more than 50 words.

## Links to files

Make every mention of a file or folder in the repo a clickable link.

1. In chat: a Markdown link with a path relative to the repo root, for example `[AI_NOTES.md](AI_NOTES.md)`. For a line, add `#L42`.
2. In `.md` files: a Markdown link with a path relative to the file that holds the link, for example `[AI_NOTES.md](../AI_NOTES.md)` from `docs/`. Do not use line anchors; they go stale.
3. Do not link files that git ignores (they are missing in a new clone), glob patterns, or text inside code blocks.
