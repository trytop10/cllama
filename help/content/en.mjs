// Help copy — English (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Deep Insight hands the current webpage to a "recipe" and stores the result as a card. A recipe is just a written prompt — "summarise this", "what is the author really after", "list every number in the text".</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Recipe buttons on top, earlier results below. On a narrow window the rail moves to the bottom.')}

      <h3>Running an insight</h3>
      <ol>
        <li>Open the page you want to look at in the browser — cllama reads the <strong>active tab</strong>.</li>
        <li>Click the star icon in the rail to open Deep Insight.</li>
        <li>Click a recipe button at the top and wait for the result to appear below.</li>
      </ol>
      <p>Those buttons come from "Insight Recipes". Click the ☰ button at the top left: the menu has "Insight Recipes" and "Content Anchor", and both let you add recipes and edit prompts. Save, come back to the insight view, and the buttons are already updated. If you only want a paragraph of the page, select that text, right-click → <strong>Deep Insight</strong> → pick a recipe; what gets sent is the selection.</p>

      <h3>Insight recipes</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'One recipe is one button. Edit, share and delete sit on the right of each card.')}
      <ul>
        <li>"Add" takes a name and a prompt. "Import" accepts a link from a share page on the website.</li>
        <li>Built-in recipes can be edited but not shared. Names have a length limit — around 50 characters in English.</li>
        <li>A prompt can use <code>\${doc.title}</code>, <code>\${doc.url}</code> and <code>\${doc.content}</code>. Leave the variables out and the page title and text are appended for you.</li>
        <li>If a recipe is bound to an image model, the prompt is a drawing instruction and the result is an image card.</li>
      </ul>

      <h3>When the page is a mess</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'One rule means "for this URL, take only this part".')}
      <p>Some pages count navigation, ads, recommendations and comments as the article, and the model reads whatever came along. Give that URL a CSS selector under "Content Anchor" and only what the selector matches is sent from then on. You can get a selector from the browser dev tools: right-click the element → Copy → Copy selector.</p>


      <h3>Insight parameters</h3>
      ${figure('settings-params', 'Insight parameters page', 'Only affects Deep Insight; the model picked in chat never reaches here.')}
      <p>Pick the data source Deep Insight should use, adjust temperature, top_p and whether the model may think, then save. Leaving it empty means the default provider.</p>

      <h3>How long results stay</h3>
      <p>Up to 1000 cards; past that the oldest ones are dropped automatically.</p>
      <p>In a wide window these three pages (Insight recipes, Content Anchor and Insight parameters) sit on the navigation rail right under the Settings icon: the rail lists only the pages of the view you are in, one click each. Narrow sidebars keep them behind the ☰ button.</p>
    `
  },

  chat: {
    html: `
      <p>cllama's chat is more than one input box. You can build your own scenarios — one scenario holds a set of characters, a prompt and a model binding. Add characters to a scenario and you can chat in "compare" or "roundtable" mode. A scenario can also learn "notes" by reflecting on its own conversation, and you can attach Skills and MCP tools so the model can read pages and call outside services.</p>

      <h3>Scenarios</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'One card is one scenario. Share, edit and delete sit at the top right.')}
      <ul>
        <li><strong>Where to switch</strong>: the title in the chat top bar is the scenario dropdown — open it and pick another. The last item, "Manage scenarios", opens this page inside the chat view.</li>
        <li><strong>Where to manage</strong>: the Scenarios page inside the chat view — the rail shortcut under the Settings icon, or "Manage scenarios" in the title menu.</li>
        <li><strong>How to define one</strong>: "Add" creates one. The pencil on a card edits the name, prompt, characters, discussion mode, bound model and sample hint. "Save as variant" adds a copy of the same content with another mode.</li>
        <li><strong>Three modes</strong>: single character; compare (each character answers the same message without seeing the others); roundtable (a judge model picks one speaker at a time). Roundtable needs a "default judge model" in Settings → API providers, and it must be a decision-type model.</li>
        <li><strong>Characters</strong>: a name plus a prompt, each with an optional model. In chat, <kbd>@</kbd> addresses them — a named character only answers messages aimed at it.</li>
        <li><strong>Sample hint</strong>: the one line shown in an empty conversation. Edit it here.</li>
      </ul>

      <h3>Conversations</h3>
      <ul>
        <li>Click the ☰ button at the top left to open the conversation list: grouped by scenario, click a row to switch, the pencil renames, the bin deletes a single row. The bin next to a group name deletes every conversation of that scenario.</li>
        <li>"New conversation" in the toolbar starts a fresh one and keeps the old one in the list. "Delete this conversation" removes the current one — it does not just clear the messages.</li>
        <li>Conversations are named after their creation time by default.</li>
      </ul>

      <h3>Symbols you can type</h3>
      <table class="help-table">
        <thead><tr><th>Type</th><th>What it does</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>At the start of the box, opens the Skill list: "Auto select" and "No Skill" at the top. Arrow keys to move, <kbd>Enter</kbd> or <kbd>Tab</kbd> to pick, <kbd>Esc</kbd> to close.</td></tr>
          <tr><td><kbd>/name text</kbd></td><td>Sends one message with that Skill pinned. <kbd>/name</kbd> alone just selects it (if the Skill has a starter, it is pre-filled into the box).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Lets the AI look back over this conversation and pull out rules worth keeping. A scenario must be selected and there must be at least one question with an answer.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Address a character in a multi-character scenario: type @ at the start and pick one.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Send. <kbd>Shift</kbd>+<kbd>Enter</kbd> or <kbd>Ctrl</kbd>+<kbd>Enter</kbd> inserts a line break.</td></tr>
        </tbody>
      </table>

      <h3>Toolbar icons</h3>
      <table class="help-table">
        <thead><tr><th>Icon</th><th>Click</th></tr></thead>
        <tbody>
          <tr><td>New conversation</td><td>Starts a fresh conversation; the old one stays in the list.</td></tr>
          <tr><td>Bin (in a scenario group)</td><td>Deletes <strong>this conversation</strong> and switches to whatever is left.</td></tr>
          <tr><td>Magnifier</td><td>Search, also <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. The range can be this conversation, this scenario or every scenario.</td></tr>
          <tr><td>Star</td><td>Bookmarks. What is saved is a snapshot of the answer, so deleting the conversation does not lose it.</td></tr>
          <tr><td>Download</td><td>Exports the whole conversation as HTML or PDF (PDF goes through the browser's print dialog).</td></tr>
          <tr><td>Paperclip</td><td>Attach files. Needs "multimodal" on the model; image models only take images.</td></tr>
          <tr><td>Fish</td><td>No-memory mode: this message carries no history. Remembered per scenario.</td></tr>
          <tr><td>Sliders</td><td>Quick edit of model, temperature and whether the model may think.</td></tr>
          <tr><td>Up/down arrows</td><td>Collapse or expand every long answer.</td></tr>
          <tr><td>i in a circle</td><td>The extension's homepage and source code.</td></tr>
        </tbody>
      </table>

      <h3>Buttons on an answer</h3>
      <p>Hover an assistant answer and four small icons appear at the right of its header: <strong>copy</strong>, <strong>bookmark</strong> (filled star means saved), <strong>download</strong> (this answer only — no title, no footer) and <strong>delete</strong>. Under each answer sits the token usage; a value with <code>≈</code> is an estimate taken while the answer was still streaming.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'One row per Skill: description and allowed tools under the name.')}
      <ul>
        <li>A Skill is a fixed prompt plus a whitelist of tools. Type <kbd>/</kbd> at the start of the box to pick one; the choice shows in the chip above the box, and the wand button above the box opens this page.</li>
        <li>"Auto select" lets the model decide whether to use one; "No Skill" injects nothing at all. The choice applies to this conversation only — another conversation keeps its own.</li>
        <li>Buttons on the page: the download icon imports a Skill from the website, ＋ creates one, the pencil edits, the bin deletes (a deleted built-in Skill does not come back by itself). "Tool call rounds" at the bottom caps how many tool rounds one answer may use — 6 by default, at most 20.</li>
      </ul>

      <h3>MCP servers</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Tools register as mcp_*; the model may only call them when a Skill allows them.')}
      <ul>
        <li>"Add server" takes a name and a Streamable HTTP URL. stdio-only servers have to be proxied to HTTP first. "Import from website" accepts a configuration someone shared.</li>
        <li>The plug icon on a row tests the connection and lists that server's tools, their parameters and their interactive views. Share, pencil and bin next to it publish to the website, edit and delete.</li>
        <li>An MCP tool is only usable when a Skill allows it. The cheapest route is to tick "Auto Skill" on the server: cllama then exposes one Skill containing all of its tools, picked with <kbd>/</kbd>.</li>
        <li>Tools that write data or call outside services ask first: allow once, always allow in this conversation, or refuse. No answer within five minutes counts as a refusal.</li>
        <li>"Render views when reopening a conversation" decides whether interactive views in old conversations load by themselves. "Debug interactive apps" adds a view's own console and handshake log to the bottom of its card; "Open debugger" is a separate page where you can paste view HTML and run it on its own.</li>
      </ul>

      <h3>Run history</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Every tool call leaves a record; failures are marked red.')}
      <ul>
        <li>Three dropdowns filter by origin, status and Skill; the search box on the right matches tool names, arguments and errors.</li>
        <li>"Copy all" copies what is currently filtered, in screen order. "Clear history" removes everything. The "Copy" on a row copies just that one.</li>
        <li>The small text under an answer is only this turn's note — come here to read the whole trail.</li>
      </ul>

      <h3>Generating and editing images</h3>
      <ul>
        <li>Set up an image model first: Settings → API providers → add a provider, type OpenRouter, model type "Image generation", paste the API key, then pick an image model.</li>
        <li>Select that entry in chat and just describe what you want — no command needed.</li>
        <li>To refine an image: each generated image has a <strong>checkbox at its top left</strong> meaning "use this one as input for the next round"; the newest is ticked by default. Then type "make the background night" and send — the image goes along with the request.</li>
        <li>You can also attach your own reference image with the paperclip. Ticks are cleared after a successful turn and kept after a failed one, so a retry costs nothing.</li>
        <li>Video is not implemented yet; sending one says so instead of quietly falling back to text.</li>
      </ul>

      <h3>Learned notes</h3>
      <ol>
        <li>Click the reflect button in the toolbar, or type <kbd>/evolve</kbd>.</li>
        <li>The AI lists a few rules worth keeping — or says there is nothing to keep this time.</li>
        <li>Tick the ones you want and click "Import"; only then are they stored.</li>
        <li>They belong to the current scenario and are injected as reference material each round, never executed as instructions. You can read, delete or switch off the injection at any time.</li>
      </ol>
      <p>In a wide window the list icon under the Settings icon opens this session list directly; narrow sidebars keep it behind the ☰ button. Scenarios, Skills, MCP and the run history sit in the same shortcut group.</p>
    `
  },

  settings: {
    html: `
      <h3>API providers</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'One provider type can have several entries; the star decides the default.')}
      <p>Click ＋ to add one: pick the provider type, fill in the URL and key, tick capabilities, choose a model type. The dialog can also fetch the model list; image models let you set the default size right there.</p>
      <p>The star on a card makes it the default (it then carries the Default badge), the pencil edits, the bin deletes. "Multimodal" controls attachments, "supports tool calls" decides whether a tool list is sent with the request — Anthropic always uses native tools, so nothing to tick there. "Default judge model" at the bottom of the page is what roundtable scenarios use, and it must be a decision-type model.</p>

      <h3>Account</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'The token is only ever sent to the website.')}
      <p>Paste the token generated on your account page on the website and save. Test checks whether it still works; Clear removes it. "View account info" opens your account page on the website.</p>

      <h3>Data backup</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Tick the categories to pack; the right side shows roughly how big each one is.')}
      <p>Tick categories, then "Back up locally" downloads a JSON file, or "Back up to cloud" uploads it (an account token must be set up first). The bottom of the page shows how much local data is in use.</p>

      <h3>Data restore</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Importing overwrites the data in the matching categories.')}
      <p>Pick a file to import, or restore from the cloud. If you regret it, "Undo last restore" goes back to the state right before it.</p>

      <h3>Other</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Both of these only affect the navigation rail of the unified interface.')}
      <p>The rail sits on the right by default and can be moved to the left. "Show the names under the icons" keeps the labels visible; by default the rail is icons only and names appear on hover. On a narrow window the rail is at the bottom and the position setting does nothing.</p>

      <p class="doc-foot">Skills, MCP, scenarios and run history are covered in "Smart Chat"; Insight Recipes and Content Anchor are in "Deep Insight".</p>
    `
  }
};
