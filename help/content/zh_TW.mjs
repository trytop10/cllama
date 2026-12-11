// Help copy — Traditional Chinese (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>深度洞察會把目前的網頁交給一個「配方」處理，結果存成卡片。配方就是一段寫好的提示詞，例如「摘要」「動機解剖」「把文中的數字列出來」。</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', '上排是配方按鈕，下面是先前的結果。視窗窄時導覽列會移到底部。')}

      <h3>怎麼跑洞察</h3>
      <ol>
        <li>在瀏覽器裡開啟你想看的網頁——cllama 讀的是<strong>目前的分頁</strong>。</li>
        <li>點導覽列上的星形圖示進入「深度洞察」。</li>
        <li>點上方的配方按鈕，等結果出現在下方。</li>
      </ol>
      <p>這排按鈕來自「洞察配方」。點左上角的三橫線，選單裡有「洞察配方」和「內容錨點」兩個入口，進去就能新增配方、改提示詞；儲存後回到洞察檢視，按鈕就換成新的了。只想處理網頁裡的一小段，也可以選取文字後按右鍵 → <strong>Deep Insight</strong> → 選配方，這時送出去的就是你選取的那段。</p>

      <h3>洞察配方</h3>
      ${figure('settings-recipes', 'Insight recipe list', '一個配方就是一個按鈕。卡片右邊是編輯、分享、刪除。')}
      <ul>
        <li>「新增」填名稱和提示詞；「匯入」可以貼上網站分享頁的連結。</li>
        <li>內建配方可以改，但不能分享。名稱有長度上限，中文大約 10 個字。</li>
        <li>提示詞裡可以寫 <code>\${doc.title}</code>、<code>\${doc.url}</code>、<code>\${doc.content}</code>；不寫變數就會把頁面標題和正文附在後面。</li>
        <li>配方綁的是圖像模型時，提示詞就是畫圖的指令，結果會是一張圖片卡。</li>
      </ul>

      <h3>頁面太雜，抓到的不一定是正文</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', '一條規則就是「這個網址 → 只取這一段」。')}
      <p>有些頁面把導覽、廣告、推薦和留言區都算進了正文，模型讀到的東西也跟著走樣。這時到「內容錨點」給這個網址配一條 CSS 選擇器，之後只把選擇器裡的內容交給模型。選擇器可以在瀏覽器開發者工具裡對元素按右鍵 → 複製 selector 取得。</p>


      <h3>洞察參數</h3>
      ${figure('settings-params', 'Insight parameters page', '只影響深度洞察，對話頁選的模型不會傳到這裡。')}
      <p>選「洞察使用的資料來源」，調溫度、top_p、要不要思考，最後按儲存。留空就用預設供應商。</p>

      <h3>結果會留多久</h3>
      <p>最多 1000 筆，超過後會自動丟掉最舊的。</p>
      <p>寬視窗時，這三頁（洞察配方、內容錨點、洞察參數）就在導覽列「設定」圖示下方——導覽列只列出目前檢視的頁面，點一下即可到達，不必開選單。窄視窗仍然使用頂欄的 ☰。</p>
    `
  },

  chat: {
    html: `
      <p>cllama 的對話不只是一個輸入框：你可以自己建場景，一組角色、提示詞和模型綁定歸一個場景；場景裡加了角色，就能用「對照式」或「圓桌式」對話；場景還能從對話裡反思出「已學的經驗」；再往上可以掛技能和 MCP 工具，讓模型去讀網頁、呼叫外部服務。</p>

      <h3>場景</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', '一張卡就是一個場景。右上角依序是分享、編輯、刪除。')}
      <ul>
        <li><strong>在哪切換</strong>：對話頂列的標題就是場景下拉，點開換一個。選單底部的「場景管理」會在對話檢視裡打開這一頁。</li>
        <li><strong>在哪管理</strong>：對話檢視裡的「場景」頁——導覽列「設定」圖示下方的小圖示，或頂列選單底部的「場景管理」。</li>
        <li><strong>怎麼定義</strong>：「新增」建一個；卡片上的鉛筆改名稱、提示詞、角色、討論模式、綁定的模型和範例提示；「另存為副本」給同一套內容再加一種模式的版本。</li>
        <li><strong>三種模式</strong>：單角色；對照式（幾個角色各自回答同一句，彼此看不到）；圓桌式（裁判模型挑人發言，一次一個）。圓桌要先在設定 → AI 服務 裡指定「預設裁判模型」，而且必須是決策類型。</li>
        <li><strong>角色</strong>：名稱加提示詞，可以各自綁模型。對話裡用 <kbd>@</kbd> 點名，被點到的角色只回答針對自己的訊息。</li>
        <li><strong>範例提示</strong>：空白對話時顯示在對話區的一句引導，在這裡改。</li>
      </ul>

      <h3>對話</h3>
      <ul>
        <li>點左上角三橫線開啟對話清單：依場景分組，點一列切過去，鉛筆改名，垃圾桶刪單列；組名後面的垃圾桶會刪掉這個場景的全部對話。</li>
        <li>工具列的「新增對話」開一段新對話，舊的留在清單裡；「刪除本對話」刪掉目前這段，不是清空訊息。</li>
        <li>對話預設用建立時間命名。</li>
      </ul>

      <h3>輸入框裡能用的符號</h3>
      <table class="help-table">
        <thead><tr><th>寫法</th><th>作用</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>在開頭輸入斜線會開啟技能清單：最上面是「Auto select」和「No Skill」。上下鍵選，<kbd>Enter</kbd> 或 <kbd>Tab</kbd> 確認，<kbd>Esc</kbd> 關掉。</td></tr>
          <tr><td><kbd>/名稱 內容</kbd></td><td>固定用這個技能送出一條訊息。只打 <kbd>/名稱</kbd> 不帶內容，就是先選中它（技能若設了開場白，會自動填進輸入框）。</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>讓 AI 回顧這段對話，提煉出能記住的規則。要先選中一個場景，而且至少有一問一答。</td></tr>
          <tr><td><kbd>@</kbd></td><td>多角色場景裡點名：在開頭輸入 @ 選角色。</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>送出。<kbd>Shift</kbd>+<kbd>Enter</kbd> 或 <kbd>Ctrl</kbd>+<kbd>Enter</kbd> 換行。</td></tr>
        </tbody>
      </table>

      <h3>工具列上的圖示</h3>
      <table class="help-table">
        <thead><tr><th>圖示</th><th>點下去</th></tr></thead>
        <tbody>
          <tr><td>新增對話</td><td>開一段新對話，舊的留在清單裡。</td></tr>
          <tr><td>垃圾桶（對話組）</td><td>刪掉<strong>目前這段對話</strong>，之後會切到剩下的對話。</td></tr>
          <tr><td>放大鏡</td><td>搜尋，快速鍵 <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>。範圍可選本對話、本場景、全部場景。</td></tr>
          <tr><td>星星</td><td>收藏夾。收藏的是回答的快照，刪掉對話也還在。</td></tr>
          <tr><td>下載</td><td>匯出整段對話，選 HTML 或 PDF（PDF 走瀏覽器列印）。</td></tr>
          <tr><td>迴紋針</td><td>加入附件。模型要勾了「多模態」才能用；圖片模型只收圖片。</td></tr>
          <tr><td>魚</td><td>無記憶模式：這條訊息不帶歷史。每個場景各自記住這個開關。</td></tr>
          <tr><td>滑桿</td><td>快速改模型、溫度、是否思考。</td></tr>
          <tr><td>上下箭頭</td><td>全部收合 / 全部展開長回答。</td></tr>
          <tr><td>圓圈裡的 i</td><td>擴充套件首頁和原始碼。</td></tr>
        </tbody>
      </table>

      <h3>回答上的按鈕</h3>
      <p>滑鼠停在一則助手回答上，標題列右側會出現四個小圖示：<strong>複製</strong>、<strong>收藏</strong>（實心星表示已收藏）、<strong>下載</strong>（只匯出這一則，沒有標題也沒有頁尾）、<strong>刪除</strong>。回答下面是 token 用量，帶 <code>≈</code> 的是串流過程中的估計值。</p>

      <h3>技能</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', '每一列一個技能，名稱下面是描述和它允許呼叫的工具。')}
      <ul>
        <li>技能是一段固定提示詞加一份工具白名單。在輸入框開頭輸入 <kbd>/</kbd> 選，選中後顯示在輸入框上方的膠囊裡；同一列的畫筆圖示也能進這個頁面。</li>
        <li>「Auto select」讓模型自己判斷要不要用；「No Skill」完全不注入。選擇只對目前這段對話生效，換對話就回到那個對話自己的選擇。</li>
        <li>頁面上的按鈕：下載圖示從網站匯入技能，＋ 新增，鉛筆編輯，垃圾桶刪除（刪掉內建技能不會自己長回來）。底部的「工具呼叫輪數」限制一次回答裡能呼叫幾輪工具，預設 6，最多 20。</li>
      </ul>

      <h3>MCP 伺服器</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', '工具會註冊成 mcp_*，但只有被技能允許時模型才能呼叫。')}
      <ul>
        <li>「新增伺服器」填名稱和 Streamable HTTP 位址；只支援 stdio 的伺服器要先轉成 HTTP。「從網站匯入」可以直接貼上別人分享的設定。</li>
        <li>列上的插頭圖示是測試連線，會列出這個伺服器有哪些工具、參數和互動檢視；旁邊的分享、鉛筆、垃圾桶分別是分享到網站、編輯、刪除。</li>
        <li>MCP 工具必須被某個技能允許才能用。最省事的是給伺服器勾上「自動 Skill」，cllama 會打包出一個只含它全部工具的技能，用 <kbd>/</kbd> 選它。</li>
        <li>會寫資料、呼叫外部服務的工具會先跳確認卡：允許一次、本對話總是允許、拒絕。五分鐘沒有回應就當作拒絕。</li>
        <li>「重新開啟對話時自動渲染互動檢視」控制舊對話裡的互動檢視要不要自動載入；「偵錯互動應用」會在卡片底部顯示檢視內部的主控台和握手過程，「開啟偵錯器」是另一個頁面，可以貼一段檢視 HTML 單獨跑。</li>
      </ul>

      <h3>執行記錄</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', '每次工具呼叫都有一筆，失敗的標紅。')}
      <ul>
        <li>三個下拉依來源、狀態、技能篩選，右邊的搜尋框可以搜工具名稱、參數和錯誤。</li>
        <li>「全部複製」把目前篩選出的記錄依畫面順序複製成文字；「清除記錄」全部刪除；每列右側的「複製」只複製這一筆。</li>
        <li>回答下面的小字只是當場的提示，要回頭看完整過程請來這裡。</li>
      </ul>

      <h3>生圖和改圖</h3>
      <ul>
        <li>先把圖像模型設好：設定 → AI 服務 → 新增供應商，類型選 OpenRouter，模型類型選「圖像生成」，填 API Key，再選一個圖像模型。</li>
        <li>在對話裡選這筆資料來源，直接寫描述送出就會出圖，不需要指令。</li>
        <li>要改圖：生成圖<strong>左上角有個核取方塊</strong>，勾上表示「拿這張做下一輪的輸入」，最新的一張預設已經勾好。然後直接寫「把背景換成夜裡」再送出，這張圖會跟著一起送出。</li>
        <li>也可以用迴紋針自己傳一張圖當參考。成功後勾選會清空，失敗會留著，方便重試。</li>
        <li>影片類型現在還不能用，送出時會直接說明。</li>
      </ul>

      <h3>已學的經驗</h3>
      <ol>
        <li>點工具列的「反思」按鈕，或打 <kbd>/evolve</kbd>。</li>
        <li>AI 會列出幾條能記住的規則，也可能說這次沒什麼可記。</li>
        <li>勾選需要的，點「匯入」才真正存下來。</li>
        <li>它只屬於目前的場景，之後每一輪都作為參考資料注入，不會被當成指令執行。可以隨時檢視、刪除或關掉注入。</li>
      </ol>
      <p>寬視窗時，「設定」圖示下方的清單圖示可以直接開啟這份會話清單；窄視窗仍用頂欄的 ☰。場景、技能、MCP 與執行記錄也在同一組捷徑裡。</p>
    `
  },

  settings: {
    html: `
      <h3>AI 服務</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', '一個服務可以有多筆設定，星號決定預設用哪一筆。')}
      <p>點 ＋ 新增設定：選服務類型、填位址和 Key、勾能力、選模型類型。彈出視窗裡還能拉取模型清單，圖像模型可以順手設定預設尺寸這些。</p>
      <p>卡片上的星號把它設為預設（會帶 Default 標籤），鉛筆編輯，垃圾桶刪除。「多模態」管附件上傳，「支援工具呼叫」決定請求裡帶不帶工具清單；Anthropic 固定用原生工具，不用勾。頁尾的「預設裁判模型」是圓桌場景要用的，必須是決策類型。</p>

      <h3>帳號</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', '權杖只會送到網站。')}
      <p>填網站帳號頁產生的權杖，儲存；測試是看權杖能不能用，清除是刪掉它。「查看帳戶資訊」會開啟網站的帳號頁。</p>

      <h3>資料備份</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', '勾選要打包的類別，右側是大約的容量和筆數。')}
      <p>勾類別 → 「資料備份」下載 JSON，或「備份到雲端」（要先設定好帳號權杖）。頁面底部顯示本機資料佔用了多少。</p>

      <h3>資料恢復</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', '匯入會覆蓋對應類別的資料。')}
      <p>選檔案匯入，或從雲端恢復。恢復完如果後悔，點「復原上次恢復」回到恢復前的狀態。</p>

      <h3>其他</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', '這兩項只影響統一介面的導覽列。')}
      <p>導覽列預設在右側，也可以放到左邊；「顯示圖示下方的文字」開啟後導覽列會常駐名稱，預設只有圖示、滑過才出現提示。視窗窄時導覽列在底部，位置設定不會生效。</p>

      <p class="doc-foot">技能、MCP、場景和執行記錄在「對話」裡講過，洞察配方和內容錨點在「洞察」裡。</p>
    `
  }
};
