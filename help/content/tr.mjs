// Help copy — Turkish (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Derin içgörü, açık olan sayfayı bir «tarife» verir ve sonucu kart olarak saklar. Tarif, yazılmış bir prompt'tan başka bir şey değildir: «şunu özetle», «yazar aslında ne istiyor», «metindeki bütün sayıları listele».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Üstte tarif düğmeleri, altında önceki sonuçlar. Dar pencerede gezinme çubuğu alta geçer.')}

      <h3>İçgörü nasıl çalıştırılır</h3>
      <ol>
        <li>Bakmak istediğin sayfayı tarayıcıda aç: cllama <strong>etkin sekmeyi</strong> okur.</li>
        <li>Gezinme çubuğundaki yıldız simgesine basıp «Derin İçgörü»yü aç.</li>
        <li>Üstteki tarif düğmesine bas ve sonucun altında çıkmasını bekle.</li>
      </ol>
      <p>Bu düğmeler «İçgörü Tarifleri»nden gelir. Sol üstteki üç çizgiye bas: menüde «İçgörü Tarifleri» ve «İçerik Bağlantısı» var; tarif eklemek ve prompt değiştirmek oradan yapılır. Kaydet, içgörü görünümüne dön, düğmeler çoktan yenilenmiş olur. Sayfanın yalnızca bir paragrafını istiyorsan o metni seç, sağ tık → <strong>Deep Insight</strong> → tarif seç; gönderilen seçtiğin kısımdır.</p>

      <h3>İçgörü Tarifleri</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Bir tarif bir düğme. Kartın sağında düzenle, paylaş, sil.')}
      <ul>
        <li>«Ekle» ad ve prompt ister. «İçe aktar» sitedeki paylaşım sayfasından bir bağlantı kabul eder.</li>
        <li>Hazır tarifler düzenlenebilir ama paylaşılamaz. Adların uzunluk sınırı var, yaklaşık 50 karakter.</li>
        <li>Prompt'ta <code>\${doc.title}</code>, <code>\${doc.url}</code> ve <code>\${doc.content}</code> kullanılabilir. Değişken yazmazsan sayfanın başlığı ve metni sonuna eklenir.</li>
        <li>Tarif bir görsel modeline bağlıysa prompt çizim talimatı olur ve sonuç görsel kartı olarak gelir.</li>
      </ul>

      <h3>Sayfa çok karışıksa</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Bir kural «bu adreste yalnızca şu bölümü al» demektir.')}
      <p>Bazı sayfalar menüyü, reklamı, önerileri ve yorumları da makale sayar ve model ne varsa okur. O adrese «İçerik Bağlantısı» altında bir CSS seçici ver; bundan sonra yalnızca seçicinin bulduğu kısım gönderilir. Seçiciyi tarayıcının geliştirici araçlarından alabilirsin: öğeye sağ tık → Kopyala → Seçiciyi kopyala.</p>


      <h3>İçgörü parametreleri</h3>
      ${figure('settings-params', 'Insight parameters page', 'Yalnız derin içgörüyü etkiler; sohbette seçilen model buraya gelmez.')}
      <p>«İçgörü AI» altında veri kaynağını seç, sıcaklığı, top_p'yi ve düşünme iznini ayarla, sonra kaydet. Boş bırakmak varsayılan sağlayıcı demektir.</p>

      <h3>Sonuçlar ne kadar kalıyor</h3>
      <p>En fazla 1000 kart; üstüne çıkınca en eski olanlar otomatik atılır.</p>
      <p>Geniş pencerede bu üç sayfa (İçgörü tarifleri, İçerik çapaları ve İçgörü parametreleri) gezinme çubuğunda Ayarlar simgesinin hemen altında durur: çubuk yalnızca açık görünümün sayfalarını listeler, her biri tek tıkla açılır. Dar pencerede ☰ düğmesinin arkasında kalırlar.</p>
    `
  },

  chat: {
    html: `
      <p>cllama'nın sohbeti tek bir yazı alanı değil. Kendi senaryolarını kurarsın: bir senaryo karakterleri, prompt'u ve model bağını bir arada tutar. Senaryoya karakter ekleyince «karşılaştırma (Compare)» ya da «yuvarlak masa (Roundtable)» modunda konuşabilirsin. Senaryo kendi konuşmasına bakıp «öğrenilen notlar» biriktirebilir; ayrıca Skill ve MCP araçları takıp modelin sayfa okumasını ve dış servisleri çağırmasını sağlayabilirsin.</p>

      <h3>Senaryolar</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Bir kart bir senaryo. Sağ üstte paylaş, düzenle, sil.')}
      <ul>
        <li><strong>Nerede değiştirilir</strong>: sohbetin üst çubuğundaki başlık senaryo menüsüdür; aç ve başkasını seç. Son madde «Senaryo Yönetimi» bu sayfayı sohbet görünümünde açar.</li>
        <li><strong>Nerede yönetilir</strong>: sohbet görünümündeki «Senaryolar» sayfası — gezinme çubuğunda Ayarlar simgesinin altındaki kısayol ya da başlık menüsündeki «Senaryo Yönetimi».</li>
        <li><strong>Nasıl tanımlanır</strong>: «Ekle» yeni bir tane kurar. Karttaki kalem adı, prompt'u, karakterleri, tartışma modunu, bağlı modeli ve örnek ipucunu değiştirir. «Kopyala» aynı içeriğin başka modda bir kopyasını ekler.</li>
        <li><strong>Üç mod</strong>: tek karakter; karşılaştırma (her karakter aynı mesaja yanıt verir, birbirini görmez); yuvarlak masa (yargıç modeli her seferinde bir konuşmacı seçer). Yuvarlak masa için Ayarlar → API sağlayıcıları altında «Varsayılan yargıç modeli» gerekir ve bu model karar türünde olmalıdır.</li>
        <li><strong>Karakterler</strong>: ad ve prompt, her birine isteğe bağlı model. Sohbette <kbd>@</kbd> ile seslenilir: adı geçen karakter yalnızca kendisine yönelen mesajlara yanıt verir.</li>
        <li><strong>Örnek ipucu</strong>: boş konuşmada görünen tek satır. Burada değiştirilir.</li>
      </ul>

      <h3>Konuşmalar</h3>
      <ul>
        <li>Sol üstteki üç çizgiye basıp konuşma listesini aç: senaryoya göre gruplu, satıra tıklayınca geçer, kalem adı değiştirir, çöp kutusu tek satırı siler. Grup adının yanındaki çöp kutusu o senaryonun bütün konuşmalarını siler.</li>
        <li>Araç çubuğundaki «Yeni sohbet» yeni bir konuşma açar, eskisi listede kalır. «Bu sohbeti sil» mevcut konuşmayı siler; mesajları boşaltmak değildir.</li>
        <li>Konuşmalar varsayılan olarak oluşturulma saatini ad alır.</li>
      </ul>

      <h3>Yazabileceğin simgeler</h3>
      <table class="help-table">
        <thead><tr><th>Yazdığın</th><th>Ne yapar</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>Alanın başında Skill listesini açar: en üstte «Skill'i otomatik seç» ve «Skill Yok». Ok tuşları gezdirir, <kbd>Enter</kbd> veya <kbd>Tab</kbd> seçer, <kbd>Esc</kbd> kapatır.</td></tr>
          <tr><td><kbd>/ad metin</kbd></td><td>O Skill sabitken tek mesaj gönderir. Yalnız <kbd>/ad</kbd> sadece seçer (Skill'in açılış mesajı varsa alana önceden dolar).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>AI bu konuşmaya geri bakıp akılda tutmaya değer kurallar çıkarır. Bir senaryo seçili olmalı ve en az bir soru-cevap bulunmalı.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Çok karakterli senaryoda seslenme: alanın başında @ yaz ve seç.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Gönderir. <kbd>Shift</kbd>+<kbd>Enter</kbd> veya <kbd>Ctrl</kbd>+<kbd>Enter</kbd> satır atlar.</td></tr>
        </tbody>
      </table>

      <h3>Araç çubuğu simgeleri</h3>
      <table class="help-table">
        <thead><tr><th>Simge</th><th>Tıklayınca</th></tr></thead>
        <tbody>
          <tr><td>Yeni sohbet</td><td>Yeni bir konuşma açar; eskisi listede kalır.</td></tr>
          <tr><td>Çöp kutusu (senaryo grubunda)</td><td><strong>Bu konuşmayı</strong> siler ve kalan olana geçer.</td></tr>
          <tr><td>Büyüteç</td><td>Arama, ayrıca <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. Kapsam bu konuşma, bu senaryo ya da tümü olabilir.</td></tr>
          <tr><td>Yıldız</td><td>Yer imleri. Saklanan şey yanıtın bir anlık görüntüsüdür; konuşma silinse de kaybolmaz.</td></tr>
          <tr><td>İndir</td><td>Konuşmanın tamamını HTML ya da PDF olarak dışa aktarır (PDF tarayıcının yazdırma penceresinden geçer).</td></tr>
          <tr><td>Ataç</td><td>Dosya ekler. Modelde «çok kipli» açık olmalı; görsel modelleri yalnızca görsel kabul eder.</td></tr>
          <tr><td>Balık</td><td>Hafızasız mod: bu mesaj geçmiş taşımaz. Senaryo başına hatırlanır.</td></tr>
          <tr><td>Kaydırıcılar</td><td>Model, sıcaklık ve düşünme iznini hızlıca değiştirir.</td></tr>
          <tr><td>Yukarı/aşağı oklar</td><td>Tüm uzun yanıtları toplar ya da açar.</td></tr>
          <tr><td>Daire içinde i</td><td>Eklentinin ana sayfası ve kaynak kodu.</td></tr>
        </tbody>
      </table>

      <h3>Bir yanıtın üstündeki düğmeler</h3>
      <p>Asistan yanıtının üzerine gelince başlık satırının sağında dört küçük simge çıkar: <strong>kopyala</strong>, <strong>yer imine ekle</strong> (dolu yıldız kaydedildi demek), <strong>indir</strong> (yalnız bu yanıt; başlık ve altlık yok) ve <strong>sil</strong>. Her yanıtın altında token kullanımı durur; <code>≈</code> işaretli değer akış sırasında tahminidir.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Her Skill için bir satır: adın altında açıklama ve izin verilen araçlar.')}
      <ul>
        <li>Skill, sabit bir prompt artı izin verilen araçlar listesidir. Alanın başında <kbd>/</kbd> yazıp birini seç; seçim alanın üstündeki kapsülde görünür, üstündeki asa simgesi de bu sayfayı açar.</li>
        <li>«Skill'i otomatik seç» kararı modele bırakır, «Skill Yok» hiçbir şey eklemez. Seçim yalnız bu konuşma için geçerlidir; başka konuşma kendi seçimini korur.</li>
        <li>Sayfadaki düğmeler: indirme simgesi siteden Skill içe aktarır, ＋ yenisini kurar, kalem düzenler, çöp kutusu siler (silinen hazır Skill kendiliğinden geri gelmez). Alttaki «Yanıt başına en fazla araç turu» bir yanıtın kaç tur kullanabileceğini sınırlar: varsayılan 6, en çok 20.</li>
      </ul>

      <h3>MCP sunucuları</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Araçlar mcp_* olarak kaydolur; model onları ancak bir Skill izin verirse çağırabilir.')}
      <ul>
        <li>«Sunucu Ekle» ad ve Streamable HTTP adresi ister. Yalnız stdio konuşan sunucular önce HTTP'ye çevrilmeli. «Import MCP from website» birinin paylaştığı yapılandırmayı kabul eder.</li>
        <li>Satırdaki fiş simgesi bağlantıyı sınar ve sunucunun araçlarını, parametrelerini ve etkileşimli görünümlerini listeler. Yanındaki paylaş, kalem ve çöp kutusu siteye paylaşır, düzenler, siler.</li>
        <li>Bir MCP aracı ancak bir Skill izin verirse kullanılabilir. En kolayı sunucuda «Skill olarak da kullan» seçeneğini işaretlemek: cllama bütün araçlarını içeren tek bir Skill sunar, <kbd>/</kbd> ile seçilir.</li>
        <li>Veri yazan ya da dış servis çağıran araçlar önce sorar: bir kez izin ver, bu sohbette her zaman izin ver, reddet. Beş dakika yanıt gelmezse ret sayılır.</li>
        <li>«Sohbeti yeniden açarken etkileşimli görünümleri oluştur» eski konuşmalardaki görünümlerin kendiliğinden yüklenip yüklenmeyeceğini belirler. «Etkileşimli uygulamalarda hata ayıkla» kartın altına görünümün kendi konsolunu ve el sıkışma kaydını ekler; «MCP App hata ayıklayıcısını aç» ayrı bir sayfadır, görünüm HTML'ini yapıştırıp tek başına çalıştırabilirsin.</li>
      </ul>

      <h3>Çalıştırma geçmişi</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Her araç çağrısı bir kayıt bırakır; başarısızlar kırmızı görünür.')}
      <ul>
        <li>Üç açılır liste kaynağa, duruma ve Skill'e göre süzer; sağdaki arama kutusu araç adlarını, argümanları ve hataları bulur.</li>
        <li>«Copy all» süzülenleri ekran sırasıyla kopyalar. «Clear history» hepsini siler. Satırdaki «Copy» yalnız o kaydı kopyalar.</li>
        <li>Yanıtın altındaki küçük yazı yalnız o turun notudur; bütün izi okumak için buraya gel.</li>
      </ul>

      <h3>Görsel üretmek ve düzeltmek</h3>
      <ul>
        <li>Önce bir görsel modeli kur: Ayarlar → API sağlayıcıları → sağlayıcı ekle, tür OpenRouter, model türü «Görsel üretimi», API anahtarını gir, sonra bir görsel modeli seç.</li>
        <li>Sohbette o sağlayıcıyı seç ve istediğini yazıp gönder; komut gerekmez.</li>
        <li>Düzeltmek için: üretilen her görselin <strong>sol üstünde bir onay kutusu</strong> var, «bunu sonraki turun girdisi olarak kullan» demek; en yenisi baştan işaretlidir. Sonra «arka planı geceye çevir» yazıp gönder, görsel de birlikte gider.</li>
        <li>Ataçla kendi referans görselini de ekleyebilirsin. Başarılı turdan sonra işaretler silinir, başarısız turdan sonra kalır ki yeniden denemek kolay olsun.</li>
        <li>Video türü henüz kullanılamıyor; gönderirken cllama bunu söyler, sessizce metne düşmez.</li>
      </ul>

      <h3>Öğrenilen notlar</h3>
      <ol>
        <li>Araç çubuğundaki «Öğrenmek için bu sohbeti değerlendir» düğmesine bas ya da <kbd>/evolve</kbd> yaz.</li>
        <li>AI akılda tutmaya değer birkaç kural listeler — ya da bu sefer tutulacak bir şey olmadığını söyler.</li>
        <li>Gerekenleri işaretle ve «İçe aktar»a bas; ancak o zaman saklanır.</li>
        <li>Yalnız mevcut senaryoya aittir ve her turda başvuru malzemesi olarak eklenir, komut olarak çalıştırılmaz. İstediğin zaman okuyabilir, silebilir ya da eklemeyi kapatabilirsin.</li>
      </ol>
      <p>Geniş pencerede Ayarlar simgesinin altındaki liste simgesi bu oturum listesini doğrudan açar; dar pencerede ☰ düğmesinin arkasında kalır. Senaryolar, Skill'ler, MCP ve çalıştırma geçmişi aynı kısayol grubundadır.</p>
    `
  },

  settings: {
    html: `
      <h3>API sağlayıcıları</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Bir sağlayıcı türünün birkaç kaydı olabilir; yıldız hangisinin varsayılan olduğunu belirler.')}
      <p>＋ ile kayıt ekle: sağlayıcı türünü seç, adresi ve anahtarı gir, yetenekleri işaretle, model türünü seç. Pencere model listesini de çekebilir; görsel modellerde varsayılan boyutu orada ayarlarsın.</p>
      <p>Karttaki yıldız onu varsayılan yapar (o zaman Default etiketi taşır), kalem düzenler, çöp kutusu siler. «Çok kipli» ekleri yönetir, «araç çağrısını destekler» istekte araç listesi gidip gitmeyeceğini belirler — Anthropic her zaman yerel araç kullanır, orada işaretlenecek bir şey yok. Sayfanın altındaki «Varsayılan yargıç modeli» yuvarlak masa senaryolarının kullandığı modeldir ve karar türünde olmalıdır.</p>

      <h3>Hesap</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'Token yalnız siteye gönderilir.')}
      <p>Sitedeki hesap sayfanda üretilen token'ı yapıştırıp kaydet. «Test» hâlâ geçerli mi diye bakar, «Temizle» siler. «Hesap bilgilerini gör» sitedeki hesap sayfanı açar.</p>

      <h3>Yedekleme</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Paketlenecek kategorileri işaretle; sağda her birinin yaklaşık boyutu yazar.')}
      <p>Kategorileri işaretle, sonra «Back up locally» bir JSON indirir ya da «Back up now» buluta yükler (önce hesap token'ı gerekir). Sayfanın altında yerel verinin ne kadar yer tuttuğu görünür.</p>

      <h3>Geri yükleme</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'İçe aktarma ilgili kategorilerin verisini üzerine yazar.')}
      <p>İçe aktarmak için dosya seç ya da buluttan geri yükle. Sonradan pişman olursan «Undo last restore» hemen önceki duruma döndürür.</p>

      <h3>Diğer</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'İkisi de yalnız birleşik arayüzün gezinme çubuğunu etkiler.')}
      <p>Gezinme çubuğu varsayılan olarak sağdadır ve sola alınabilir. «Simgelerin altında adları göster» açıkken adlar hep görünür; varsayılan olarak çubukta yalnız simgeler vardır ve adlar üzerine gelince çıkar. Dar pencerede çubuk altta olur ve konum ayarı iş görmez.</p>

      <p class="doc-foot">Skills, MCP, senaryolar ve çalıştırma geçmişi «Sohbet» bölümünde; içgörü tarifleri ve içerik bağlantısı «İçgörü» bölümünde anlatılıyor.</p>
    `
  }
};
