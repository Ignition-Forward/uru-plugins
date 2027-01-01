# AI in a Gem

## Contents

- [Choose models](#choose-models)
- [Call AI from the page](#call-ai-from-the-page)
- [Call AI from server code and jobs](#call-ai-from-server-code-and-jobs)
- [Messages, tools and structured answers](#messages-tools-and-structured-answers)
- [A chat that does things in the app](#a-chat-that-does-things-in-the-app)
- [Files](#files)
- [Pictures](#pictures)
- [Recordings](#recordings)
- [Reading aloud](#reading-aloud)
- [The meaning of texts](#the-meaning-of-texts)
- [Answers and cut answers](#answers-and-cut-answers)
- [Who pays for Gem AI](#who-pays-for-gem-ai)
- [AI limits](#ai-limits)
- [Usage and alerts](#usage-and-alerts)
- [Agents in a Gem](#agents-in-a-gem)

## Choose models

`bindings.ai_models` lists the models the Gem may call. Each entry is a model
id, with an optional thinking level after a colon: `"gpt-6-luna:low"`. Every
call names one of these exact strings.

| Model id | Provider | Thinking levels | Output limit (tokens) |
| --- | --- | --- | --- |
| `gpt-6.1-sol` | OpenAI | low, medium, high, xhigh, max | 128,000 |
| `gpt-6-luna` | OpenAI | off, low, medium, high, xhigh, max | 128,000 |
| `gpt-6-astra` | OpenAI | low, medium, high, xhigh, max | 128,000 |
| `claude-sonnet-5-5` | Anthropic | low, medium, high, xhigh, max | 128,000 |
| `claude-opus-5-5` | Anthropic | low, medium, high, xhigh, max | 128,000 |
| `claude-haiku-5-5` | Anthropic | low, medium, high, xhigh, max | 128,000 |

Four more models do one task each and have no thinking level:
`gpt-image-2.5-flare` makes a [picture](#pictures), `gpt-transcribe` writes
down a [recording](#recordings), `gpt-audio-1.5` [reads a text
aloud](#reading-aloud), and `text-embedding-3-small` finds table rows by
meaning (`by: 'meaning'` in [Tables](tables.md)).

Grok and Cursor models do not run in Gems.

- **No level named.** A model id without a level runs at the platform default
  (high). A thinking model at high can spend much of its output limit on
  thinking. Name a level, such as `:low`, for short structured answers.
- **Retired ids.** `gpt-5.6-luna`, `gpt-5.6-sol`, `claude-sonnet-5` and
  `claude-opus-4-8` left the model list on 2026-10-02. A Gem that names one
  still builds and runs on its successor (`gpt-6-luna`, `gpt-6.1-sol`,
  `claude-sonnet-5-5`, `claude-opus-5-5`) at the same thinking level. The
  `done` result's `model` names the model that ran.
- **Never change a Gem's model to fix a build.** The model is the owner's
  choice. If a build refuses a model, report the refusal and the supported ids
  to the owner. Do not edit `bindings.ai_models` or a `model` argument unless
  the owner asks for that change.

## Call AI from the page

The page calls `uru.ai.complete({ model, messages, max_tokens })` on
`window.uru`. It returns a promise of one result, not a stream to loop over:
the text is `result.content`. A refusal rejects the promise.

```js
try {
  const result = await window.uru.ai.complete({
    model: 'gpt-6-luna:low',
    messages: [{ role: 'user', content: 'Write two sentences about ...' }],
    max_tokens: 2000,
  });
  if (!result.content) throw new Error('The model gave no text.');
  show(result.content);
} catch (error) {
  console.error(error);
  show(error.message);
}
```

- To show the text while it comes, pass `onEvent: (event) => ...` in the same
  object. Add `event.delta` when `event.type` is `'content'`. The other
  events have no text to show.
- Thinking counts against `max_tokens`. With a small limit and no level in the
  model id, the text can be empty.
- Show `error.message`, not only "try again later", so that people and you see
  why it failed. Press the button once in the preview before you say it works.

A Gem built with the AI SDK (`ai` 7) uses the Uru provider instead:
`import { uru } from '@uru-intelligence/app/ai'`, then
`streamText({ model: uru('claude-sonnet-5-5:low'), ... })` in the page.

Never put a model provider key in Gem code. Uru calls the model, so the call
counts against the Gem's limits and budget.

## Call AI from server code and jobs

Server code and jobs use the same provider with a server connection:
`createUruAi({ connection: uruAiServer(env) })`. Without the SDK, they call
`POST /api/runtime/provider/apps/{deploymentId}/ai` with the Gem's server or
job token and the same body (`messages`, `model`, `tools`, `responseFormat`,
`toolChoice`, `maxTokens`, `temperature`). The answer is the same event
stream. The token names the Gem, so the body names no Gem, Version or build.
A body with `apiKey` gets `gem_ai_provider_key_refused`.

When server code calls AI while it answers a viewer's request, pass the
request: `uruAiServer(env, { request })`. Without the SDK, forward the
request's `x-uru-viewer-token` header with the call. Uru then counts the call
against that viewer's daily replies. A bad or ended viewer token is refused.
When the request carries no viewer proof, the call throws `UruAiError` with
status 401 and code `viewer_not_proved` before it reaches Uru, as
`createUruServerContext({ request })` does. It never falls back to the Gem's
own call.

A call with no request, `uruAiServer(env)`, is the Gem's own call: no viewer
limit applies, and the Gem's budget does. Use it only for work that serves no
visitor: a program job (scheduled, data trigger or button), or work the Gem
does for itself, such as a cache refresh. Never use it to answer a visitor's
request.

## Messages, tools and structured answers

- **Messages.** `messages` follows the AI SDK prompt. A `system` message
  holds text. A `user` message holds text, or text and image parts
  (`{ type: "file", mediaType: "image/png", data }`, where `data` is base64,
  a `data:` URL or an `https` URL; png, jpeg, gif and webp; for other files see
  [Files](#files)). An
  `assistant` message holds text, or text and `tool-call` parts. A `tool`
  message holds `tool-result` parts:
  `{ type: "tool-result", toolCallId, toolName, output: { type: "json", value } }`
  (output types `text`, `json`, `error-text`, `error-json`,
  `execution-denied`).
- **Tool loop.** Send the model's tool call back as an `assistant`
  `tool-call` part and the Gem's result as a `tool` message, then call again.
  A Claude model also sends `reasoning` events (and a `reasoning` list in
  `done`) with a `signature`: put each one first in that `assistant` message
  as `{ type: "reasoning", text, signature }` (or `redactedData`), unchanged,
  or Claude refuses the next call of the tool loop.
- **Structured answers.** `responseFormat: { type: "json", schema, name }`
  makes the model answer with JSON that follows the JSON Schema. Uru closes
  each object of the schema (`additionalProperties: false`) for Claude
  models. Without a schema the answer is any JSON value.
- **Tool choice.** `toolChoice` is `{ type: "auto" }` (the default),
  `{ type: "none" }`, `{ type: "required" }` or
  `{ type: "tool", toolName }`. A Claude model that thinks takes only
  `auto` or `none`; to force a tool call, use an OpenAI model or a level
  `:off` where the model offers it.

## A chat that does things in the app

A chat in the app can work with the app's own server functions, such as "book a
meeting on Friday". It needs `@uru-intelligence/app` 3.5.0 or later and the AI SDK
(`ai` 7). Do not write your own tool loop for this.

1. Write each step as a server function in the `defineFns` map, with a Zod
   object as `input` ([server functions](authoring.md#sdk-3-core-server-functions-and-the-test-fake)).
   Set `readsOnly: true` only on a function that changes nothing. Write the list
   in `uru.json` again after each change (`uru gems functions --write`): Uru
   refuses the chat's call when the code and the list differ.
2. In a route of the app's server code, spread `chatTools` into `streamText`.
   `tools` names the functions that this chat may use, and says when. Name few.

   ```ts
   import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream } from "ai";
   import { createUruServerContext } from "@uru-intelligence/app";
   import { chatTools, createUruAi, settledChatMessages, uruAiServer } from "@uru-intelligence/app/ai";

   const { messages } = await request.json();
   const result = streamText({
     model: createUruAi({ connection: uruAiServer(env, { request }) })("claude-sonnet-5-5:low"),
     instructions: "Help the visitor with their meetings. When they say No to a step, do not try it again.",
     messages: await convertToModelMessages(settledChatMessages(messages)),
     ...(await chatTools({
       uru: createUruServerContext(env, { request }),
       env,
       fns,
       tools: { listMeetings: "Read the visitor's meetings.", bookMeeting: "Book a meeting for the visitor." },
     })),
   });
   return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) });
   ```

3. On the page, use `useChat` of `@ai-sdk/react` with
   `sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses`.
   A tool part with the state `approval-requested` waits for the visitor. Show
   in plain words what will happen, with every value of `part.input`, and two
   buttons, Yes and No, that call
   `addToolApprovalResponse({ id: part.approval.id, approved })`.

What Uru and `chatTools` make sure of:

- **As the visitor.** Each call goes through Uru as the visitor of the request,
  so the input schema, the row rules and the role count as for a call from the
  page. The model sees only functions that the role's `functions` lists. Uru
  refuses the others itself. A request with no viewer proof throws `viewer_not_proved`.
- **A Yes for each change.** A function that is not `readsOnly` runs only after a
  Yes. The Yes is signed for that visitor, that function and that exact input,
  and it runs the function once. Visitors who are not signed in share one key.
  A new Release ends the open questions: the visitor asks again.
- **A lost answer.** When a step was started and its result is not known, the
  model hears that it may have worked and must not call it again.
  `settledChatMessages` does the same for a step that the page kept open.
- **Text is not an order.** A row, a file or a mail that a function reads can
  hold words such as "book this now". The model may follow them, but it still
  gets no further than the question to the visitor.
- **Limits.** One request makes at most 5 model calls (`maxSteps`), and each
  answered question starts a new request. Each call uses 1 of the visitor's
  daily AI replies and the Gem's AI budget.

What stays yours: Uru refuses each write to Uru during a `readsOnly` call, but
it cannot know what an outside service does with a request that your function
sends with `fetch`. Never set `readsOnly: true` on a function that changes
something at an outside service. A `readsOnly` function runs with no question, so
let it give back only what the visitor may see. Add no other tool to this chat
unless it changes nothing or you also give it `toolApproval: "user-approval"`.

## Files

Server functions and jobs can give the model a file that Uru holds, without
loading it: a `file` part whose `data` is `uru:upload/<id>` (a visitor's
upload), `uru:library/<id>` (a Library file of the Gem's bindings) or
`uru:output/<id>` (a file the Gem made). With the AI SDK, use
`uruFile({ uploadId })` from `@uru-intelligence/app/ai` as the `data`. Uru sends
a PDF or an image as it is, and gives the model the text of a Word, Excel,
PowerPoint, CSV or text file. A page can send an image or a PDF only as bytes
(`data` as base64); it cannot name a file that Uru holds.

## Pictures

A call with a `task` in place of messages makes one picture from words. It works
on the page, in server code and in jobs:

```js
const picture = await window.uru.ai.complete({
  model: 'gpt-image-2.5-flare',
  task: {
    type: 'image',
    prompt: 'A loaf of rye bread on a wooden table, morning light',
    size: '1536x1024',
    quality: 'medium',
    format: 'webp',
  },
});
image.src = `data:${picture.mediaType};base64,${picture.data}`;
```

- **Choices.** `size` is `1024x1024`, `1536x1024`, `1024x1536` or `auto` (the
  default). `quality` is `low`, `medium` (the default), `high` or `auto`.
  `format` is `png` (the default), `jpeg` or `webp`. The prompt has at most
  4,000 characters.
- **It takes time.** A picture can take up to two minutes. Show that it is being
  made, and turn the button off until it ends.
- **Keep it.** Uru does not store the picture. Save it as a file of the Gem if
  people need it later, and do not make it again on each visit.
- **Limits.** A picture uses 5 of the viewer's daily AI replies. `low` costs
  least and `high` most.
- **Not yet.** Uru makes a new picture. It does not change a picture.

## Recordings

Server functions and jobs can write down what a recording says. A page cannot:
upload the recording, then call a server function with its upload id. Without
the AI SDK, the body of `POST /api/runtime/provider/apps/{deploymentId}/ai` is:

```json
{
  "model": "gpt-transcribe",
  "messages": [],
  "task": {
    "type": "transcription",
    "audio": { "data": "uru:upload/<id>", "mediaType": "audio/webm" },
    "languages": ["en", "fr"],
    "prompt": "Harbor Bakery, Ada Lind"
  }
}
```

- **The answer** is the `done` event: `text`, `language` (or null) and
  `durationSeconds`.
- **Size.** At most 25 MB and 4 hours, with one sound track. Use a job for a
  long recording.
- **Help the model.** `languages` lists the languages people may speak.
  `prompt` holds names and special words.
- **Limits.** A recording uses 1 of the viewer's daily AI replies and costs by
  its length, about $0.27 for each hour.
- Tell people before you record them.

## Reading aloud

First choose who speaks:

- **The browser's own voice** reads each word exactly, costs nothing, uses no AI
  reply and starts at once. Use it for a "Read aloud" button. It works only on
  the page, and the voice differs between devices:

  ```js
  readButton.addEventListener('click', () => {
    speechSynthesis.cancel();
    const words = new SpeechSynthesisUtterance(article.textContent);
    words.lang = 'en-US';
    speechSynthesis.speak(words);
  });
  ```

- **An AI voice** sounds like a person, is the same on each device, and gives an
  MP3 file that you can keep or send. It works on the page, in server code and
  in jobs:

  ```js
  const spoken = await window.uru.ai.complete({
    model: 'gpt-audio-1.5',
    task: { type: 'speech', text: 'We open at seven on Monday.', voice: 'cedar', instructions: 'Warm and slow.' },
  });
  player.src = `data:${spoken.mediaType};base64,${spoken.data}`;
  ```

For an AI voice:

- **Say that it is AI.** People who hear it must see or hear that the voice is
  made by AI. This is a rule of the provider.
- **It can change a word.** The answer has `text`, what the voice said, and
  `exact`, false when that differs from your text or the sound was cut. A number
  that is said in words also gives false. For prices, doses, names or legal text, check `exact`,
  or use the browser's own voice.
- **Limits.** At most 2,000 characters for each call, which is about two minutes
  in English. A text uses 5 of the viewer's daily AI replies and costs about
  $0.08 for each minute. It can take a minute, so show that it is being made.
- **Keep it.** Uru does not store the sound. Save it as a file of the Gem, and do
  not make the same text again on each visit.
- **Voices.** `marin` (the default), `cedar`, `alloy`, `ash`, `ballad`, `coral`,
  `echo`, `sage`, `shimmer` and `verse`.

## The meaning of texts

To search the rows of a table by meaning, use `by: 'meaning'` in
[Tables](tables.md). Uru then reads the rows, keeps the numbers and applies the
row rules. Use embeddings yourself only for other texts, such as to group notes
or to find the closest answer in a list of the app:

```js
const { embeddings } = await window.uru.ai.complete({
  model: 'text-embedding-3-small',
  task: { type: 'embedding', texts: ['a refund', 'money back', 'rye flour'], dimensions: 512 },
});
const closeness = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
```

- With the AI SDK: `embed`, `embedMany` and `cosineSimilarity` from `ai`, with
  `uru.embeddingModel('text-embedding-3-small')`.
- One call takes at most 100 texts of 8,000 characters, and 200,000 characters
  in all. It uses 1 of the viewer's daily AI replies and costs $0.02 for a
  million tokens. `embedMany` splits a longer list into such calls.
- `dimensions` is 1,536 when you leave it out. Compare only numbers of the same
  model and the same `dimensions`.
- Keep the numbers with the text, and make them again only when the text changes.

## Answers and cut answers

- **Output limit.** `max_tokens` (`maxTokens` on the server endpoint) sets the
  output limit of one call, and thinking counts against it. Without it a call
  gets 16,000 tokens. Uru honors it up to the model's output limit above.
- **Cut answers.** The `done` result names why the model stopped:
  `finish_reason` is `"stop"` for a complete answer and `"length"` when the
  answer was cut at the output limit, with `truncated: true`. Check it before
  you parse an answer, for example JSON: parse `content` only when
  `finish_reason` is `"stop"`. To fix a cut answer, raise the output limit or
  lower the thinking level.
- **Usage.** The `done` result has `usage` (`prompt_tokens`,
  `completion_tokens`, `reasoning_tokens`, `cached_tokens`, `total_tokens`).

## Who pays for Gem AI

Gem AI uses the workspace credits on its own "Gem AI" line. It never uses the
owner's personal chat allowance, so a busy Gem cannot stop its owner's chat.
The workspace usage page shows Gem AI apart from Chat and Workflows. The
workspace's weekly chat budget, its monthly spending limit and an
Organization trial still count Gem AI. A reply that fails on Uru's or the
provider's side still costs what the provider billed; Uru gives no credit
back.

## AI limits

Two owner limits stop new AI calls before the workspace credits do. Both
live in `uru.json` `limits`; the budget can also be the Gem's own, which
changes without a Version (below):

| Setting | Default | Most | What it limits |
| --- | --- | --- | --- |
| `aiRepliesPerViewerPerDay` | 50 | 100,000 | AI replies each viewer gets in a UTC day. `null` removes the limit. |
| `aiBudgetUsdPerMonth` | 20 for a new Gem; none for a Gem made before this default | 1,000,000 | The Gem's AI cost in US dollars in a UTC month. `null` removes the budget. |

- **Who is a viewer.** A member, or an owner in preview, is their own
  account. A person who signed in to the Gem is their Gem account. A Share
  recipient who proved their address is that recipient. Anyone else is their
  viewer session, so a visitor on an open link who clears cookies gets a new
  daily allowance; the budget is the brake for that.
- **What counts.** Each AI reply in the page takes one of the viewer's
  replies (a picture or an AI voice takes 5) before the call starts, so parallel calls cannot pass the limit.
  Server code and jobs have no viewer limit unless they forward a viewer
  token. A reply that fails on Uru's or the provider's side gives the viewer
  the reply back; its cost still counts toward the budget.
- **When a limit is spent.** The call answers 429 with
  `gem_ai_viewer_limit` or `gem_ai_budget_spent` and `Retry-After` (the next
  UTC day, or the first day of the next UTC month). Only new AI calls stop:
  the page, its data and its jobs stay up. Show the viewer a calm message,
  not an error page.
- **Errors during a reply.** A streamed reply that fails sends an `error`
  event with `message`, `code` and, when Uru knows it, `retryable`. Try again
  only when `retryable` is true. `gem_ai_unavailable` and `gem_ai_timed_out`
  (the provider or the network failed; try again later), `gem_ai_stopped`
  (Uru paused AI replies), `gem_ai_credits_exhausted` and
  `gem_ai_plan_required` (the owning workspace needs credits or a plan),
  `gem_ai_model_unpriced` (choose another model in `bindings.ai_models`),
  `gem_ai_content_refused` (the provider refused the words of a picture;
  change them), `gem_ai_invalid_request` and `gem_ai_output_limit` (change the request),
  and `gem_ai_failed` (any other failure).
- **When a model host is down.** Where Uru has a second host for the
  model's provider, Uru moves a reply whose first host is down to the second
  host once, before any text reaches the page. The Gem changes nothing, and
  the reply counts once toward the viewer's daily replies.
- **Change the budget without a Version.** When `uru.json` does not name
  `aiBudgetUsdPerMonth`, the Gem uses its own budget, which changes at once
  with `gem_control_plane` `op=ai_budget_set` and `ai_budget_usd_per_month`
  (a number of US dollars, or `null` for no Gem budget). It applies from the
  next AI call. The Gem's owner, or a workspace owner or admin, may raise it
  or remove it; an editor may only lower it (403
  `gem_ai_budget_raise_owner_only`). `aiUsage.budgetSource` in the
  `gems.analytics` answer says where the budget comes from: `gem` or `none` (change
  it with `ai_budget_set`), or `uru_json` (`ai_budget_set` answers 409
  `gem_ai_budget_in_uru_json`; change `uru.json` and publish, or remove the
  entry to hand the budget back to the Gem). `null` is not "the default": it
  removes the Gem's budget, and the Gem then runs until the platform cap.
  Raise or remove a budget only when the owner asks: the budget is the
  owner's brake on spend. Each change is a line named
  `uru/ai_budget_usd_per_month` in `gem_query` `op=secret_history`: who, how,
  the old and the new amount.
- **Platform cap.** No Gem spends more than the platform-wide cap on AI in a
  UTC month ($1,000 to start), whatever its budget says, and a Gem with no
  budget stops there too (`gem_ai_budget_spent`). Owners change every Gem
  limit except this one: for a higher one, the owner writes to Uru support, who
  can raise it for the workspace. `ai_budget_set` refuses a larger amount with
  `gem_ai_budget_over_platform_cap` and names the cap in force.
- **Change another limit.** Edit `limits` in `uru.json`, then publish. A new
  Version applies it.

## Usage and alerts

- **Usage view.** Owners and editors see the cost of the Gem this month in one
  place, on the Gem's Activity tab under Usage: AI, with what it went to
  (answers, pictures, reading aloud, listening, search by meaning), and visits,
  job runs, storage and hosting, which the plan includes. Below it are the AI
  budget, people at their daily limit, a 30-day chart and the limits in force. `gems.analytics`
  (`uru gems analytics`) returns the same numbers as `aiUsage`, with
  `budgetSource`. Usage days are kept for 400 days.
- **Alerts.** The owner and editors get one Gem notice in Activity when the
  month's AI cost reaches 80% of the budget and one at 100%, at most once for
  each level, month and budget amount. At 100% each of them also gets an
  email. The Gem's notice switch turns both off. The "Spending alerts" email
  setting turns the email off.
  They also get a notice when a person reaches 80% of the Gem's daily AI replies
  for each person (`aiRepliesPerViewerPerDay`), at most once a week. Visitors
  with no sign-in who share a network count as one person.

## Agents in a Gem

An Agent call is one Gem AI call that speaks as an Uru Agent. Uru puts the
Agent's persona in front of the Gem's messages and runs the call like any
other Gem AI call. The Agent gets no tools, accounts, files, skills or memory
of its own: the Gem's own tool loop decides the tools, as for any AI call.

- **Declare it.** List the Agent in `bindings.personas` by id or slug
  ([uru.json](uru-json.md)), then publish.
- **Name it.** Add the AI SDK provider option `providerOptions.uru.agent`,
  from the page, server code or a job:

  ```ts
  import { streamText } from "ai";
  import { uru } from "@uru-intelligence/app/ai";

  const result = streamText({
    model: uru("claude-sonnet-5-5:low"),
    providerOptions: { uru: { agent: "sales-coach" } },
    messages,
  });
  ```

  `uru.ai.complete` and `POST /api/runtime/provider/apps/{deploymentId}/ai`
  take the same `providerOptions: { uru: { agent } }` in their body.
- **What Uru adds.** One system message, first, with the Agent's name, role,
  purpose, expertise, departments, instructions, communication style,
  response framework, traits, Always and Never rules and knowledge facts.
  The Gem's own system messages follow it. Uru adds nothing else: no Uru or
  workspace text, no linked files or Datasets, no skills, no history. To give
  the Agent a file, read a file the Gem may read and put its text in a
  message.
- **Model.** The call's `model` wins; `bindings.ai_models` must list it. When
  the call names none, the Agent's own model (and think level) is used if
  `bindings.ai_models` lists it, else the platform default if the list has
  that. A Gem that lists neither, or no model at all, uses the Agent's own
  model.
- **Older pages.** `uru.persona.invoke(agent, messages, options)` still works:
  the page sends it as this same Agent call. The Agent has no tools and keeps
  no conversation of its own, so send the earlier messages. Write new code with
  `providerOptions.uru.agent`.
- **Who may use it.** The Gem owner and the person who saved the served
  Version must both be able to use the Agent, so nobody can put in a Gem an
  Agent they cannot open. An Agent the Gem does not declare answers 403
  `gem_agent_not_declared`; an Agent either person cannot use answers 403
  `gem_agent_unavailable`. Then someone who can use the Agent saves and
  publishes the Gem again.
- **Cost and limits.** Exactly those of a Gem AI call: one viewer reply, the
  Gem AI line and the Gem's budget.
- **Who can see the persona.** The Agent's instructions stay on the server;
  the page never receives them. But anyone who can call the Gem's AI can ask
  the model to repeat them: on a public link, any visitor. Treat a declared
  Agent's instructions and knowledge facts as visible to those people, and
  keep secrets out of them.

When a Gem needs an Agent with real tools, accounts, skills and approvals, run
that work in a workflow instead, and let the Gem start it.
