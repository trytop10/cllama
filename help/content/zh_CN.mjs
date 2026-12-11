// Help copy — Simplified Chinese (the source language for the other 14 files).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>深度洞察把当前网页交给一个「配方」处理，结果存成卡片。配方就是一段写好的提示词，比如「摘要」「动机解剖」「把文中的数字列出来」。</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', '上面一排是配方按钮，下面是之前的结果。窗口窄时导航条会移到底部。')}

      <h3>如何洞察</h3>
      <ol>
        <li>在浏览器里打开你要看的网页——插件读的是<strong>当前标签页</strong>。</li>
        <li>点导航条上的星形图标进入「深度洞察」。</li>
        <li>点顶部的配方按钮，等结果出现在下面。</li>
      </ol>
      <p>这排按钮来自「洞察配方」。点左上角的三横线，菜单里有「洞察配方」和「内容锚点」两个入口，进去就能加配方、改提示词；保存后回到洞察视图，按钮就换成新的。只想处理网页里的一小段，也可以选中文字后右键 → <strong>Deep Insight</strong> → 选配方，这时送出去的是你选中的那段。</p>

      <h3>洞察配方</h3>
      ${figure('settings-recipes', 'Insight recipe list', '一条配方就是一个按钮。卡片右边是编辑、分享、删除。')}
      <ul>
        <li>「新增」填名字和提示词；「导入」可以粘网站分享页的链接。</li>
        <li>内置配方能改，但不能分享。名字有长度上限，中文大约 10 个字。</li>
        <li>提示词里可以写 <code>\${doc.title}</code>、<code>\${doc.url}</code>、<code>\${doc.content}</code>；不写变量就把页面标题和正文附在后面。</li>
        <li>配方绑的是图像模型时，提示词就是画图的指令，结果会是一张图片卡。</li>
      </ul>

      <h3>页面太杂，抓到的不一定是正文</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', '一条规则就是「这个网址 → 只取这一段」。')}
      <p>有的页面把导航、广告、推荐和评论区都算进了正文，模型读到的东西就跟着走样。这时去「内容锚点」给这个网址配一条 CSS 选择器，之后只把选择器里的内容交给模型。选择器可以在浏览器开发者工具里右键元素 → 复制 selector 拿到。</p>


      <h3>洞察参数</h3>
      ${figure('settings-params', 'Insight parameters page', '只影响深度洞察，聊天页选的模型不会传到这里。')}
      <p>选「洞察使用的数据源」，调温度、top_p、要不要思考，最后点保存。留空就用默认提供商。</p>

      <h3>结果会留多久</h3>
      <p>最多 1000 条，超过后自动丢掉最早的。</p>
      <p>宽窗口时，这三页（洞察配方、内容锚点、洞察参数）就在导航条「设置」图标下方——导航条只列出当前视图的页面，点一下即可到达，不必开菜单。窄窗口仍然走顶栏的 ☰。</p>
    `
  },

  chat: {
    html: `
      <p>cllama 的聊天不是只有一个输入框：你可以自己建场景，一套角色、提示词和模型绑定归一个场景；场景里加了角色，就能用「对照式」或「圆桌式」聊天；场景还能从对话里反思出「已学经验」；再往上可以挂技能和 MCP 工具，让模型去查网页、调外部服务。</p>

      <h3>场景</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', '一张卡是一个场景。右上角依次是分享、编辑、删除。')}
      <ul>
        <li><strong>在哪切换</strong>：聊天顶栏的标题就是场景下拉，点开换一个。下拉菜单底部的「场景管理」就在聊天视图里打开这一页。</li>
        <li><strong>在哪管理</strong>：聊天视图里的「场景」页——导航条「设置」图标下方的小图标，或顶栏下拉底部的「场景管理」。</li>
        <li><strong>怎么定义</strong>：「新增」建一个；卡片上的铅笔改名称、提示词、角色、讨论模式、绑定的模型和样例提示；「另存为副本」给同一套内容再加一种模式的版本。</li>
        <li><strong>三种模式</strong>：单角色；对照式（几个角色各自回答同一句，互相看不到）；圆桌式（裁判模型挑人发言，一次一个）。圆桌要先在设置 → AI 服务 里指定「默认裁判模型」，而且必须是决策类型。</li>
        <li><strong>角色</strong>：名称加提示词，可以各自绑模型。聊天里用 <kbd>@</kbd> 点名，被点到的角色只回答针对自己的消息。</li>
        <li><strong>样例提示</strong>：空会话时显示在聊天区的一句引导，在这里改。</li>
      </ul>

      <h3>会话</h3>
      <ul>
        <li>点左上角三横线打开会话列表：按场景分组，点一行切过去，铅笔改名，垃圾桶删单条；组名后面的垃圾桶删掉这个场景的全部会话。</li>
        <li>工具条的「新建会话」开一段新对话，旧的留在列表里；「删除本对话」删掉当前这段，不是清空消息。</li>
        <li>会话默认用创建时间命名。</li>
      </ul>

      <h3>输入框里能用的符号</h3>
      <table class="help-table">
        <thead><tr><th>写法</th><th>作用</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>打头输入斜杠打开技能列表：最上面是「Auto select」和「No Skill」。上下键选，<kbd>Enter</kbd> 或 <kbd>Tab</kbd> 确认，<kbd>Esc</kbd> 关掉。</td></tr>
          <tr><td><kbd>/名称 内容</kbd></td><td>固定用这个技能发一条消息。只打 <kbd>/名称</kbd> 不带内容，就是先选中它（技能若设了开场白，会自动填进输入框）。</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>让 AI 回顾这段对话，提炼能记住的规则。要先选中一个场景，而且至少有一问一答。</td></tr>
          <tr><td><kbd>@</kbd></td><td>多角色场景里点名：打头输入 @ 选角色。</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>发送。<kbd>Shift</kbd>+<kbd>Enter</kbd> 或 <kbd>Ctrl</kbd>+<kbd>Enter</kbd> 换行。</td></tr>
        </tbody>
      </table>

      <h3>工具条上的图标</h3>
      <table class="help-table">
        <thead><tr><th>图标</th><th>点下去</th></tr></thead>
        <tbody>
          <tr><td>新建会话</td><td>开一段新对话，旧的留在列表里。</td></tr>
          <tr><td>垃圾桶（会话组）</td><td>删掉<strong>当前这段对话</strong>，之后会切到剩下的会话。</td></tr>
          <tr><td>放大镜</td><td>搜索，快捷键 <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>。范围可选本对话、本场景、全部场景。</td></tr>
          <tr><td>星星</td><td>收藏夹。收藏的是回答的快照，删掉会话也还在。</td></tr>
          <tr><td>下载</td><td>导出整段对话，选 HTML 或 PDF（PDF 走浏览器打印）。</td></tr>
          <tr><td>纸夹</td><td>上传附件。模型要勾了「多模态」才能用；图片模型只收图片。</td></tr>
          <tr><td>鱼</td><td>无记忆模式：这条消息不带历史。每个场景单独记这个开关。</td></tr>
          <tr><td>滑杆</td><td>快速改模型、温度、是否思考。</td></tr>
          <tr><td>上下箭头</td><td>全部折叠 / 全部展开长回答。</td></tr>
          <tr><td>圆圈里的 i</td><td>插件主页和源码。</td></tr>
        </tbody>
      </table>

      <h3>回答上的按钮</h3>
      <p>鼠标停在一条助手回答上，标题行右侧会出现四个小图标：<strong>复制</strong>、<strong>收藏</strong>（实心星表示已收藏）、<strong>下载</strong>（只导出这一条，没标题也没页脚）、<strong>删除</strong>。回答下面是 token 用量，带 <code>≈</code> 的是流式过程中的估算值。</p>

      <h3>技能</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', '每行一个技能，名字下面是描述和它允许调用的工具。')}
      <ul>
        <li>技能是一段固定提示词加一份工具白名单。输入框打头输入 <kbd>/</kbd> 选，选中后显示在输入框上方的胶囊里；同一行的画笔图标也能进这个页面。</li>
        <li>「Auto select」让模型自己判断要不要用；「No Skill」完全不注入。选择只对当前这段对话生效，换会话就回到那个会话自己的选择。</li>
        <li>页面上的按钮：下载图标从网站导入技能，＋ 新建，铅笔编辑，垃圾桶删除（删掉内置技能不会自己长回来）。底部「工具调用轮数」限制一次回答里能调几轮工具，默认 6，最多 20。</li>
      </ul>

      <h3>MCP 服务器</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', '工具会注册成 mcp_*，但只有被技能允许时模型才能调用。')}
      <ul>
        <li>「添加服务器」填名字和 Streamable HTTP 地址；只支持 stdio 的服务器要先转成 HTTP。「从网站导入」可以直接粘别人分享的配置。</li>
        <li>行上的插头图标是测试连接，会列出这个服务器有哪些工具、参数和交互界面；旁边的分享、铅笔、垃圾桶分别是分享到网站、编辑、删除。</li>
        <li>MCP 工具必须被某个技能允许才能用。最省事的是给服务器勾上「自动 Skill」，插件会打包出一个只含它全部工具的技能，用 <kbd>/</kbd> 选它。</li>
        <li>写数据、调外部服务的工具会先弹确认卡：允许一次、本会话总是允许、拒绝。5 分钟不响应按拒绝处理。</li>
        <li>「重开会话时渲染视图」控制历史会话里的交互界面要不要自动加载；「调试交互应用」会在卡片底部显示视图内部的控制台和握手过程，「打开调试器」是单独的页面，可以粘一段视图 HTML 单独跑。</li>
      </ul>

      <h3>运行记录</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', '每次工具调用都有一条，失败的标红。')}
      <ul>
        <li>三个下拉按来源、状态、技能筛选，右边的搜索框可以搜工具名、参数和错误。</li>
        <li>「复制全部」把当前筛选出的记录按屏幕顺序复制成文本；「清空记录」全删；每条右侧的「复制」只复制这一条。</li>
        <li>回答下面的小字只是当场的提示，要回头看完整过程来这里。</li>
      </ul>

      <h3>生图和改图</h3>
      <ul>
        <li>先把图像模型配好：设置 → AI 服务 → 添加供应商，类型选 OpenRouter，模型类型选「图像生成」，填 API Key，再选一个图像模型。</li>
        <li>聊天里选这条数据源，直接写描述发送就出图，不需要命令。</li>
        <li>要改图：生成图<strong>左上角有个复选框</strong>，勾上表示「拿这张做下一轮的输入」，最新一张默认已经勾好。然后直接写「把背景换成夜里」再发送，这张图会跟着一起提交。</li>
        <li>也可以用纸夹自己传一张图当参考。成功后勾选会清空，失败会留着，方便重试。</li>
        <li>视频类型现在还不能用，发送时会直接说。</li>
      </ul>

      <h3>已学经验</h3>
      <ol>
        <li>点工具条的「反思」按钮，或者打 <kbd>/evolve</kbd>。</li>
        <li>AI 会列几条能记住的规则，也可能说这次没什么可记的。</li>
        <li>勾选需要的，点「导入」才真正存下来。</li>
        <li>它只属于当前场景，之后每轮作为参考资料注入，不会被当成命令执行。可以随时查看、删除或关掉注入。</li>
      </ol>
      <p>宽窗口时，「设置」图标下方的列表图标可以直接打开这份会话列表；窄窗口仍用顶栏的 ☰。场景、技能、MCP 和运行记录也在同一组快捷入口里。</p>
    `
  },

  settings: {
    html: `
      <h3>AI 服务</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', '一个服务可以有多条配置，星标决定默认用哪条。')}
      <p>点 ＋ 添加配置：选服务类型、填地址和 Key、勾能力、选模型类型。弹窗里还能拉取模型列表，图像模型可以顺手设置默认尺寸这些。</p>
      <p>卡片上的星标把它设为默认（会带 Default 标签），铅笔编辑，垃圾桶删除。「多模态」管附件上传，「支持工具调用」决定请求里带不带工具列表；Anthropic 固定用原生工具，不用勾。页底的「默认裁判模型」是圆桌场景要用的，必须是决策类型。</p>

      <h3>账号</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', '令牌只发给网站。')}
      <p>填网站账号页生成的令牌，保存；测试是看令牌能不能用，清除是删掉它。「查看账户信息」会打开网站的账号页。</p>

      <h3>数据备份</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', '勾选要打包的类别，右侧是大概的体积和条数。')}
      <p>勾类别 → 「数据备份」下 JSON，或「备份到云端」（要先配好账号令牌）。页面底部显示本地数据占用了多少。</p>

      <h3>数据恢复</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', '导入会覆盖对应类别的数据。')}
      <p>选文件导入，或者从云端恢复。恢复完如果后悔，点「撤销上次恢复」回到恢复前的状态。</p>

      <h3>其他</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', '这两项只影响统一界面的导航条。')}
      <p>导航条默认在右侧，也可以放到左边；「显示图标下方的文字」打开后导航条会常显名称，默认只有图标、悬停出提示。窄窗口导航条在底部，位置设置不起作用。</p>

      <p class="doc-foot">技能、MCP、场景和运行记录在「聊天」里讲过，洞察配方和内容锚点在「洞察」里。</p>
    `
  }
};
