// Help copy — German (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Einblick gibt die aktuelle Webseite an ein „Rezept“ weiter und legt das Ergebnis als Karte ab. Ein Rezept ist nichts weiter als ein geschriebener Prompt – „fass das zusammen“, „was will der Autor wirklich“, „liste alle Zahlen im Text auf“.</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Oben die Rezept-Schaltflächen, darunter frühere Ergebnisse. Im schmalen Fenster wandert die Leiste nach unten.')}

      <h3>Wie ein Einblick läuft</h3>
      <ol>
        <li>Öffne die Seite im Browser, um die es geht – cllama liest den <strong>aktiven Tab</strong>.</li>
        <li>Klicke in der Navigationsleiste auf das Sternsymbol, um „Einblick“ zu öffnen.</li>
        <li>Klicke oben auf ein Rezept und warte, bis das Ergebnis darunter erscheint.</li>
      </ol>
      <p>Diese Schaltflächen kommen aus „Einblicke-Rezepte“. Klicke oben links auf die drei Striche: Das Menü hat „Einblicke-Rezepte“ und „Inhaltsanker“, dort legst du Rezepte an und änderst Prompts. Nach dem Speichern gehst du zurück in die Einblick-Ansicht, und die Schaltflächen sind schon aktualisiert. Willst du nur einen Absatz der Seite, markiere den Text, Rechtsklick → <strong>Deep Insight</strong> → Rezept wählen; gesendet wird dann die Auswahl.</p>

      <h3>Einblicke-Rezepte</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Ein Rezept ist eine Schaltfläche. Rechts an der Karte sitzen Bearbeiten, Teilen und Löschen.')}
      <ul>
        <li>„Neu“ nimmt einen Namen und einen Prompt. „Importieren“ akzeptiert einen Link von einer Freigabeseite der Webseite.</li>
        <li>Mitgelieferte Rezepte lassen sich ändern, aber nicht teilen. Namen haben eine Längengrenze, im Deutschen etwa 50 Zeichen.</li>
        <li>Ein Prompt kann <code>\${doc.title}</code>, <code>\${doc.url}</code> und <code>\${doc.content}</code> verwenden. Lässt du die Variablen weg, werden Titel und Text der Seite angehängt.</li>
        <li>Hängt ein Rezept an einem Bildmodell, ist der Prompt eine Zeichenanweisung und das Ergebnis eine Bildkarte.</li>
      </ul>

      <h3>Wenn die Seite ein Durcheinander ist</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Eine Regel heißt: „für diese URL nur diesen Teil nehmen“.')}
      <p>Manche Seiten zählen Navigation, Werbung, Empfehlungen und Kommentare zum Artikel, und das Modell liest mit, was mitkommt. Gib dieser URL unter „Inhaltsanker“ einen CSS-Selektor, und ab dann wird nur noch übergeben, was der Selektor trifft. Den Selektor bekommst du in den Entwicklerwerkzeugen: Rechtsklick auf das Element → Kopieren → Selektor kopieren.</p>


      <h3>Einblick-Parameter</h3>
      ${figure('settings-params', 'Insight parameters page', 'Gilt nur für Einblick; das im Chat gewählte Modell kommt hier nie an.')}
      <p>Wähle unter „Einblick-KI“ die Datenquelle, stelle Temperatur, top_p und ob das Modell denken darf ein und speichere. Leer bedeutet: Standardanbieter.</p>

      <h3>Wie lange Ergebnisse bleiben</h3>
      <p>Bis zu 1000 Karten; darüber fallen die ältesten automatisch heraus.</p>
      <p>In einem breiten Fenster stehen diese drei Seiten (Rezepte für die Tiefenanalyse, Inhaltsanker und Analyseparameter) in der Navigationsleiste direkt unter dem Einstellungen-Symbol: Sie zeigt nur die Seiten der aktuellen Ansicht, jeder Eintrag ist ein Klick. In schmalen Fenstern bleiben sie hinter ☰.</p>
    `
  },

  chat: {
    html: `
      <p>Der Chat von cllama ist mehr als ein Eingabefeld. Du legst eigene Szenarien an: ein Szenario bündelt Figuren, Prompt und Modellbindung. Mit Figuren im Szenario chattest du im Vergleichsmodus („Compare“) oder im Roundtable-Modus („Roundtable“). Ein Szenario kann außerdem aus seinem eigenen Verlauf „gelernte Notizen“ ziehen, und du kannst Skills und MCP-Werkzeuge anhängen, damit das Modell Seiten liest und fremde Dienste aufruft.</p>

      <h3>Szenarien</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Eine Karte ist ein Szenario. Oben rechts: Teilen, Bearbeiten, Löschen.')}
      <ul>
        <li><strong>Wo umschalten</strong>: Der Titel in der oberen Leiste des Chats ist das Szenario-Menü – aufklappen und ein anderes wählen. Der letzte Eintrag „Szenario-Verwaltung“ öffnet diese Seite direkt in der Chat-Ansicht.</li>
        <li><strong>Wo verwalten</strong>: die Seite „Szenarien“ in der Chat-Ansicht – das Symbol unter dem Einstellungen-Symbol in der Leiste oder „Szenario-Verwaltung“ im Titelmenü.</li>
        <li><strong>Wie anlegen</strong>: „Neu“ erstellt eins. Der Stift auf der Karte ändert Name, Prompt, Figuren, Diskussionsmodus, gebundenes Modell und Beispielhinweis. „Duplizieren“ legt eine Kopie desselben Inhalts mit einem anderen Modus an.</li>
        <li><strong>Drei Modi</strong>: eine Figur; Vergleich (jede Figur antwortet auf dieselbe Nachricht, ohne die anderen zu sehen); Roundtable (ein Richtermodell wählt jeweils eine sprechende Figur). Roundtable braucht unter Einstellungen → API-Anbieter ein „Standard-Richtermodell“, und das muss ein Entscheidungsmodell sein.</li>
        <li><strong>Figuren</strong>: Name plus Prompt, jeweils mit optionalem Modell. Im Chat sprichst du sie mit <kbd>@</kbd> an – eine genannte Figur antwortet nur auf Nachrichten an sie.</li>
        <li><strong>Beispielhinweis</strong>: die eine Zeile, die im leeren Chat steht. Hier änderst du sie.</li>
      </ul>

      <h3>Chats</h3>
      <ul>
        <li>Klicke oben links auf die drei Striche, um die Chatliste zu öffnen: nach Szenario gruppiert, ein Klick wechselt, der Stift benennt um, der Papierkorb löscht eine Zeile. Der Papierkorb hinter einem Gruppennamen löscht jeden Chat dieses Szenarios.</li>
        <li>„Neuer Chat“ in der Werkzeugleiste beginnt einen neuen Chat und lässt den alten in der Liste stehen. „Diesen Chat löschen“ entfernt den aktuellen – es leert nicht nur die Nachrichten.</li>
        <li>Chats werden standardmäßig nach ihrer Erstellzeit benannt.</li>
      </ul>

      <h3>Zeichen, die du tippen kannst</h3>
      <table class="help-table">
        <thead><tr><th>Eingabe</th><th>Wirkung</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>Am Feldanfang öffnet sich die Skill-Liste: oben „Skill automatisch wählen“ und „Kein Skill“. Pfeiltasten bewegen, <kbd>Enter</kbd> oder <kbd>Tab</kbd> bestätigt, <kbd>Esc</kbd> schließt.</td></tr>
          <tr><td><kbd>/Name Text</kbd></td><td>Sendet eine Nachricht fest mit diesem Skill. <kbd>/Name</kbd> allein wählt ihn nur aus (hat der Skill eine Startnachricht, wird sie vorgefüllt).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Lässt die KI über diesen Chat zurückblicken und Regeln herausziehen, die sich lohnen. Dafür muss ein Szenario gewählt sein und es muss mindestens eine Frage mit Antwort geben.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Eine Figur in einem Szenario mit mehreren Figuren ansprechen: @ am Anfang tippen und auswählen.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Senden. <kbd>Shift</kbd>+<kbd>Enter</kbd> oder <kbd>Ctrl</kbd>+<kbd>Enter</kbd> fügt einen Zeilenumbruch ein.</td></tr>
        </tbody>
      </table>

      <h3>Symbole in der Werkzeugleiste</h3>
      <table class="help-table">
        <thead><tr><th>Symbol</th><th>Klick</th></tr></thead>
        <tbody>
          <tr><td>Neuer Chat</td><td>Beginnt einen neuen Chat, der alte bleibt in der Liste.</td></tr>
          <tr><td>Papierkorb (in einer Szenariogruppe)</td><td>Löscht <strong>diesen Chat</strong> und wechselt zu dem, was übrig ist.</td></tr>
          <tr><td>Lupe</td><td>Suche, auch <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. Der Bereich ist dieser Chat, dieses Szenario oder alle Szenarien.</td></tr>
          <tr><td>Stern</td><td>Lesezeichen. Gespeichert wird ein Schnappschuss der Antwort, ein gelöschter Chat nimmt sie also nicht mit.</td></tr>
          <tr><td>Download</td><td>Exportiert den ganzen Chat als HTML oder PDF (PDF über den Druckdialog des Browsers).</td></tr>
          <tr><td>Büroklammer</td><td>Dateien anhängen. Am Modell muss „Multimodal“ gesetzt sein; Bildmodelle nehmen nur Bilder.</td></tr>
          <tr><td>Fisch</td><td>Ohne Gedächtnis: diese Nachricht trägt keinen Verlauf mit. Pro Szenario gemerkt.</td></tr>
          <tr><td>Schieberegler</td><td>Schnell Modell, Temperatur und ob das Modell denken darf, ändern.</td></tr>
          <tr><td>Pfeile hoch/runter</td><td>Alle langen Antworten ein- oder ausklappen.</td></tr>
          <tr><td>i im Kreis</td><td>Startseite und Quellcode der Erweiterung.</td></tr>
        </tbody>
      </table>

      <h3>Schaltflächen an einer Antwort</h3>
      <p>Fährst du über eine Antwort des Assistenten, erscheinen rechts in der Kopfzeile vier kleine Symbole: <strong>Kopieren</strong>, <strong>Merken</strong> (gefüllter Stern heißt gespeichert), <strong>Herunterladen</strong> (nur diese Antwort – ohne Titel, ohne Fußzeile) und <strong>Löschen</strong>. Unter jeder Antwort steht der Token-Verbrauch; ein Wert mit <code>≈</code> ist eine Schätzung aus dem Streaming.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Eine Zeile pro Skill: Beschreibung und erlaubte Werkzeuge unter dem Namen.')}
      <ul>
        <li>Ein Skill ist ein fester Prompt plus eine Positivliste von Werkzeugen. Tippe <kbd>/</kbd> am Feldanfang, um eins zu wählen; die Wahl steht als Chip über dem Feld, und das Zauberstab-Symbol darüber öffnet diese Seite.</li>
        <li>„Skill automatisch wählen“ überlässt dem Modell die Entscheidung, „Kein Skill“ fügt gar nichts ein. Die Wahl gilt nur für diesen Chat – ein anderer Chat behält seine eigene.</li>
        <li>Schaltflächen auf der Seite: das Download-Symbol importiert einen Skill von der Webseite, ＋ legt einen an, der Stift bearbeitet, der Papierkorb löscht (ein gelöschter mitgelieferter Skill kommt nicht von selbst zurück). „Höchstens Werkzeugrunden pro Antwort“ begrenzt, wie viele Runden eine Antwort nutzen darf – standardmäßig 6, höchstens 20.</li>
      </ul>

      <h3>MCP-Server</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Werkzeuge erscheinen als mcp_*; aufrufen darf sie das Modell nur, wenn ein Skill sie erlaubt.')}
      <ul>
        <li>„Server hinzufügen“ nimmt einen Namen und eine Streamable-HTTP-Adresse. Server, die nur stdio können, brauchen vorher einen HTTP-Proxy. „Import MCP from website“ übernimmt eine weitergegebene Konfiguration.</li>
        <li>Das Stecker-Symbol an einer Zeile testet die Verbindung und listet die Werkzeuge, ihre Parameter und interaktiven Ansichten. Teilen, Stift und Papierkorb daneben veröffentlichen, bearbeiten und löschen.</li>
        <li>Ein MCP-Werkzeug ist nur nutzbar, wenn ein Skill es erlaubt. Am einfachsten setzt du am Server „Diesen Server auch als Skill bereitstellen“: cllama stellt dann einen Skill mit allen seinen Werkzeugen bereit, wählbar mit <kbd>/</kbd>.</li>
        <li>Werkzeuge, die Daten schreiben oder fremde Dienste aufrufen, fragen vorher: einmal erlauben, in diesem Chat immer erlauben, ablehnen. Ohne Antwort nach fünf Minuten gilt das als Ablehnung.</li>
        <li>„Interaktive Ansichten beim erneuten Öffnen eines Chats rendern“ entscheidet, ob Ansichten in alten Chats von selbst laden. „Interaktive Apps debuggen“ hängt Konsole und Handshake einer Ansicht unten an ihre Karte; „MCP-App-Debugger öffnen“ ist eine eigene Seite, auf der du Ansichts-HTML einfügen und für sich laufen lassen kannst.</li>
      </ul>

      <h3>Ausführungsverlauf</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Jeder Werkzeugaufruf hinterlässt einen Eintrag; Fehlschläge sind rot.')}
      <ul>
        <li>Drei Auswahlfelder filtern nach Herkunft, Status und Skill; das Suchfeld rechts findet Werkzeugnamen, Argumente und Fehler.</li>
        <li>„Copy all“ kopiert das aktuell Gefilterte in Bildschirmreihenfolge. „Clear history“ löscht alles. „Copy“ an einer Zeile kopiert nur diese.</li>
        <li>Der kleine Text unter einer Antwort ist nur der Hinweis dieses Durchgangs – den ganzen Verlauf liest du hier.</li>
      </ul>

      <h3>Bilder erzeugen und ändern</h3>
      <ul>
        <li>Richte zuerst ein Bildmodell ein: Einstellungen → API-Anbieter → Anbieter hinzufügen, Typ OpenRouter, Modelltyp „Bildgenerierung“, API-Schlüssel eintragen, dann ein Bildmodell wählen.</li>
        <li>Wähle diesen Eintrag im Chat und beschreibe einfach, was du willst – kein Befehl nötig.</li>
        <li>Zum Ändern: Jedes erzeugte Bild hat <strong>oben links ein Kästchen</strong> für „dieses Bild als Eingabe der nächsten Runde nehmen“; das neueste ist standardmäßig gesetzt. Tippe dann „mach den Hintergrund zu Nacht“ und sende – das Bild geht mit.</li>
        <li>Du kannst auch mit der Büroklammer ein eigenes Referenzbild anhängen. Nach einer erfolgreichen Runde werden die Häkchen geleert, nach einer fehlgeschlagenen bleiben sie für einen neuen Versuch stehen.</li>
        <li>Video ist noch nicht umgesetzt; beim Senden sagt cllama das, statt still auf Text zurückzufallen.</li>
      </ul>

      <h3>Gelernte Notizen</h3>
      <ol>
        <li>Klicke in der Werkzeugleiste auf „Diesen Chat reflektieren, um daraus zu lernen“ oder tippe <kbd>/evolve</kbd>.</li>
        <li>Die KI listet ein paar Regeln, die sich zu behalten lohnen – oder sagt, dass diesmal nichts dabei ist.</li>
        <li>Hake die gewünschten an und klicke „Importieren“; erst dann werden sie gespeichert.</li>
        <li>Sie gehören zum aktuellen Szenario und werden jede Runde als Referenzmaterial eingefügt, nie als Anweisung ausgeführt. Du kannst sie jederzeit lesen, löschen oder das Einfügen abschalten.</li>
      </ol>
      <p>In einem breiten Fenster öffnet das Listensymbol unter dem Einstellungen-Symbol diese Sitzungsliste direkt; in schmalen Fenstern bleibt sie hinter ☰. Szenarien, Skills, MCP und der Ausführungsverlauf liegen in derselben Gruppe.</p>
    `
  },

  settings: {
    html: `
      <h3>API-Anbieter</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Ein Anbietertyp kann mehrere Einträge haben; der Stern bestimmt den Standard.')}
      <p>Klicke ＋, um einen Eintrag anzulegen: Anbietertyp wählen, Adresse und Schlüssel eintragen, Fähigkeiten anhaken, Modelltyp wählen. Im Dialog kannst du auch die Modellliste abrufen; bei Bildmodellen setzt du dort gleich die Standardgröße.</p>
      <p>Der Stern auf einer Karte macht sie zum Standard (sie trägt dann das Default-Abzeichen), der Stift bearbeitet, der Papierkorb löscht. „Multimodal“ steuert Anhänge, „unterstützt Werkzeugaufrufe“ entscheidet, ob eine Werkzeugliste mitgeschickt wird – Anthropic nutzt immer native Werkzeuge, dort ist nichts anzuhaken. Das „Standard-Richtermodell“ unten auf der Seite brauchen Roundtable-Szenarien, und es muss ein Entscheidungsmodell sein.</p>

      <h3>Konto</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'Das Token geht nur an die Webseite.')}
      <p>Füge das Token ein, das auf deiner Kontoseite der Webseite erzeugt wurde, und speichere. „Testen“ prüft, ob es noch gilt, „Löschen“ entfernt es. „Kontoinformationen ansehen“ öffnet deine Kontoseite im Web.</p>

      <h3>Sichern</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Kategorien anhaken; rechts steht ungefähr, wie groß jede ist.')}
      <p>Kategorien anhaken, dann lädt „Back up locally“ eine JSON-Datei herunter, oder „Back up now“ lädt sie in die Cloud (dafür muss ein Konto-Token hinterlegt sein). Unten auf der Seite steht, wie viel lokale Daten belegt sind.</p>

      <h3>Wiederherstellen</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Importieren überschreibt die Daten der passenden Kategorien.')}
      <p>Datei auswählen und importieren oder aus der Cloud wiederherstellen. Reut es dich danach, bringt „Undo last restore“ den Stand von davor zurück.</p>

      <h3>Sonstiges</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Beides betrifft nur die Navigationsleiste der einheitlichen Oberfläche.')}
      <p>Die Navigationsleiste sitzt standardmäßig rechts und lässt sich nach links verschieben. „Namen unter den Symbolen anzeigen“ lässt die Beschriftungen stehen; standardmäßig zeigt sie nur Symbole und Namen beim Überfahren. Im schmalen Fenster sitzt sie unten, dann wirkt die Positionseinstellung nicht.</p>

      <p class="doc-foot">Skills, MCP, Szenarien und Ausführungsverlauf stehen unter „Chat“; Einblicke-Rezepte und Inhaltsanker unter „Einblick“.</p>
    `
  }
};
