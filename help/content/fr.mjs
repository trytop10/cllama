// Help copy — French (a translation of content/zh_CN.mjs).

import { figure } from '../help-figure.mjs';

export const HELP_BLOCKS = {
  insight: {
    html: `
      <p>Analyse approfondie confie la page courante à une « recette » et enregistre le résultat sous forme de carte. Une recette n'est qu'un prompt écrit : « résume ceci », « qu'est-ce que l'auteur veut vraiment », « liste tous les chiffres du texte ».</p>

      ${figure('insight', 'The Deep Insight view with recipe buttons and two result cards', 'Les boutons de recette en haut, les résultats précédents en dessous. En fenêtre étroite la barre passe en bas.')}

      <h3>Lancer une analyse</h3>
      <ol>
        <li>Ouvre la page à examiner dans le navigateur : cllama lit l'<strong>onglet actif</strong>.</li>
        <li>Clique sur l'icône en étoile de la barre de navigation pour ouvrir « Analyse approfondie ».</li>
        <li>Clique sur une recette en haut et attends que le résultat apparaisse en dessous.</li>
      </ol>
      <p>Ces boutons viennent de « Recettes d'analyse ». Clique en haut à gauche sur les trois traits : le menu contient « Recettes d'analyse » et « Ancre de contenu », où tu ajoutes des recettes et modifies les prompts. Enregistre, reviens à la vue d'analyse, et les boutons sont déjà à jour. Pour ne traiter qu'un paragraphe, sélectionne ce texte, clic droit → <strong>Deep Insight</strong> → choisis une recette ; c'est la sélection qui part.</p>

      <h3>Recettes d'analyse</h3>
      ${figure('settings-recipes', 'Insight recipe list', 'Une recette est un bouton. À droite de chaque carte : modifier, partager, supprimer.')}
      <ul>
        <li>« Ajouter » demande un nom et un prompt. « Importer » accepte un lien depuis une page de partage du site.</li>
        <li>Les recettes fournies se modifient mais ne se partagent pas. Les noms ont une limite de longueur, environ 50 caractères.</li>
        <li>Un prompt peut utiliser <code>\${doc.title}</code>, <code>\${doc.url}</code> et <code>\${doc.content}</code>. Sans ces variables, le titre et le texte de la page sont ajoutés à la suite.</li>
        <li>Si la recette est liée à un modèle d'image, le prompt est une consigne de dessin et le résultat une carte image.</li>
      </ul>

      <h3>Quand la page est un fouillis</h3>
      ${figure('settings-anchors', 'Content anchor list with a URL and a CSS selector', 'Une règle signifie « pour cette URL, ne prends que cette partie ».')}
      <p>Certaines pages comptent la navigation, la publicité, les recommandations et les commentaires comme faisant partie de l'article, et le modèle lit ce qui vient avec. Donne à cette URL un sélecteur CSS dans « Ancre de contenu » : dès lors, seul ce que le sélecteur atteint est envoyé. Le sélecteur s'obtient dans les outils de développement : clic droit sur l'élément → Copier → Copier le sélecteur.</p>


      <h3>Paramètres d’analyse</h3>
      ${figure('settings-params', 'Insight parameters page', 'Concerne uniquement l’analyse approfondie ; le modèle choisi dans le chat n’arrive jamais ici.')}
      <p>Choisis la source de données sous « IA d'Insight », règle la température, top_p et le droit de réfléchir, puis enregistre. Laisser vide signifie le fournisseur par défaut.</p>

      <h3>Combien de temps restent les résultats</h3>
      <p>Jusqu'à 1000 cartes ; au-delà, les plus anciennes sont retirées automatiquement.</p>
      <p>Dans une fenêtre large, ces trois pages (Recettes d'analyse, Ancrage de contenu et Paramètres de l'analyse) se trouvent dans la barre de navigation, juste sous l'icône Réglages : elle liste uniquement les pages de la vue courante, un clic suffit. Dans une fenêtre étroite, elles restent derrière ☰.</p>
    `
  },

  chat: {
    html: `
      <p>Le chat de cllama n'est pas qu'un champ de saisie. Tu crées tes propres scénarios : un scénario réunit des personnages, un prompt et un modèle associé. Avec des personnages, tu discutes en mode comparaison (« Compare ») ou table ronde (« Roundtable »). Un scénario peut aussi tirer des « notes » de sa propre conversation, et tu peux y attacher des Skills et des outils MCP pour que le modèle lise des pages et appelle des services externes.</p>

      <h3>Scénarios</h3>
      ${figure('settings-scenarios', 'Scenario management with two scenarios and their row actions', 'Une carte, un scénario. En haut à droite : partager, modifier, supprimer.')}
      <ul>
        <li><strong>Où changer</strong> : le titre de la barre du haut du chat est le menu des scénarios ; ouvre-le et choisis-en un autre. Le dernier élément, « Gestion des Scénarios », ouvre cette page dans la vue chat.</li>
        <li><strong>Où gérer</strong> : la page Scénarios dans la vue chat : le raccourci de la barre sous l'icône Réglages, ou « Gestion des Scénarios » dans le menu du titre.</li>
        <li><strong>Comment définir</strong> : « Ajouter » en crée un. Le crayon de la carte modifie le nom, le prompt, les personnages, le mode de discussion, le modèle associé et l'indication d'exemple. « Dupliquer » ajoute une copie du même contenu avec un autre mode.</li>
        <li><strong>Trois modes</strong> : un seul personnage ; comparaison (chaque personnage répond au même message sans voir les autres) ; table ronde (un modèle juge désigne qui parle, un à la fois). La table ronde exige un « Modèle juge par défaut » dans Réglages → Fournisseurs d’API, et ce doit être un modèle de décision.</li>
        <li><strong>Personnages</strong> : un nom et un prompt, chacun avec un modèle facultatif. Dans le chat, on les interpelle avec <kbd>@</kbd> : un personnage nommé ne répond qu'aux messages qui lui sont adressés.</li>
        <li><strong>Indication d'exemple</strong> : la ligne affichée dans une conversation vide. Elle se modifie ici.</li>
      </ul>

      <h3>Conversations</h3>
      <ul>
        <li>Clique en haut à gauche sur les trois traits pour ouvrir la liste : groupée par scénario, un clic bascule, le crayon renomme, la corbeille supprime une ligne. La corbeille à côté du nom d'un groupe supprime toutes les conversations de ce scénario.</li>
        <li>« Nouveau chat » dans la barre d'outils commence une nouvelle conversation et laisse l'ancienne dans la liste. « Supprimer ce chat » supprime la conversation en cours ; ce n'est pas un simple effacement des messages.</li>
        <li>Les conversations portent par défaut le nom de leur date de création.</li>
      </ul>

      <h3>Symboles à taper</h3>
      <table class="help-table">
        <thead><tr><th>Saisie</th><th>Effet</th></tr></thead>
        <tbody>
          <tr><td><kbd>/</kbd></td><td>En début de champ, ouvre la liste des Skills : « Choisir un Skill automatiquement » et « Aucun Skill » en tête. Flèches pour se déplacer, <kbd>Enter</kbd> ou <kbd>Tab</kbd> pour choisir, <kbd>Esc</kbd> pour fermer.</td></tr>
          <tr><td><kbd>/nom texte</kbd></td><td>Envoie un message avec ce Skill épinglé. <kbd>/nom</kbd> seul le sélectionne (si le Skill a un message d'ouverture, il est prérempli).</td></tr>
          <tr><td><kbd>/evolve</kbd></td><td>Demande à l'IA de relire cette conversation et d'en tirer des règles à retenir. Il faut un scénario sélectionné et au moins une question avec sa réponse.</td></tr>
          <tr><td><kbd>@</kbd></td><td>Interpeller un personnage dans un scénario à plusieurs : tape @ en début de champ puis choisis.</td></tr>
          <tr><td><kbd>Enter</kbd></td><td>Envoyer. <kbd>Shift</kbd>+<kbd>Enter</kbd> ou <kbd>Ctrl</kbd>+<kbd>Enter</kbd> insère un retour à la ligne.</td></tr>
        </tbody>
      </table>

      <h3>Icônes de la barre d'outils</h3>
      <table class="help-table">
        <thead><tr><th>Icône</th><th>Clic</th></tr></thead>
        <tbody>
          <tr><td>Nouveau chat</td><td>Commence une conversation ; l'ancienne reste dans la liste.</td></tr>
          <tr><td>Corbeille (dans un groupe de scénario)</td><td>Supprime <strong>cette conversation</strong> et bascule sur celle qui reste.</td></tr>
          <tr><td>Loupe</td><td>Rechercher, aussi <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>F</kbd>. La portée peut être cette conversation, ce scénario ou tous les scénarios.</td></tr>
          <tr><td>Étoile</td><td>Favoris. C'est un instantané de la réponse qui est enregistré : supprimer la conversation ne le perd pas.</td></tr>
          <tr><td>Téléchargement</td><td>Exporte toute la conversation en HTML ou PDF (le PDF passe par la boîte d'impression du navigateur).</td></tr>
          <tr><td>Trombone</td><td>Joindre des fichiers. Il faut « multimodal » sur le modèle ; les modèles d'image n'acceptent que des images.</td></tr>
          <tr><td>Poisson</td><td>Mode sans mémoire : ce message ne porte aucun historique. Réglé par scénario.</td></tr>
          <tr><td>Curseurs</td><td>Modifier vite le modèle, la température et le droit de réfléchir.</td></tr>
          <tr><td>Flèches haut/bas</td><td>Replier ou déplier toutes les longues réponses.</td></tr>
          <tr><td>i dans un cercle</td><td>La page d'accueil et le code source de l'extension.</td></tr>
        </tbody>
      </table>

      <h3>Boutons sur une réponse</h3>
      <p>Survole une réponse de l'assistant : quatre petites icônes apparaissent à droite de son entête — <strong>copier</strong>, <strong>favori</strong> (étoile pleine = enregistrée), <strong>télécharger</strong> (cette réponse seulement, sans titre ni pied de page) et <strong>supprimer</strong>. Sous chaque réponse figure la consommation de tokens ; une valeur avec <code>≈</code> est une estimation pendant le flux.</p>

      <h3>Skills</h3>
      ${figure('settings-skills', 'Skills page with built-in skills and tool chips', 'Une ligne par Skill : description et outils autorisés sous le nom.')}
      <ul>
        <li>Un Skill est un prompt fixe plus une liste blanche d'outils. Tape <kbd>/</kbd> en début de champ pour en choisir un ; le choix s'affiche dans la pastille au-dessus du champ, et l'icône de baguette au-dessus ouvre cette page.</li>
        <li>« Choisir un Skill automatiquement » laisse le modèle décider ; « Aucun Skill » n'injecte rien. Le choix ne vaut que pour cette conversation : une autre garde le sien.</li>
        <li>Boutons de la page : l'icône de téléchargement importe un Skill depuis le site, ＋ en crée un, le crayon modifie, la corbeille supprime (un Skill fourni supprimé ne revient pas tout seul). « Nombre maximal de tours d’outils par réponse » plafonne le nombre de tours qu'une réponse peut utiliser : 6 par défaut, 20 au maximum.</li>
      </ul>

      <h3>Serveurs MCP</h3>
      ${figure('settings-mcp', 'MCP servers page with a demo server and the two rendering switches', 'Les outils sont enregistrés en mcp_* ; le modèle ne peut les appeler qu si un Skill les autorise.')}
      <ul>
        <li>« Ajouter un serveur » demande un nom et une adresse Streamable HTTP. Les serveurs qui ne parlent que stdio ont besoin d'un proxy HTTP au préalable. « Import MCP from website » accepte une configuration partagée.</li>
        <li>L'icône de prise sur une ligne teste la connexion et liste les outils, leurs paramètres et leurs vues interactives. Partager, crayon et corbeille à côté publient sur le site, modifient et suppriment.</li>
        <li>Un outil MCP n'est utilisable que si un Skill l'autorise. Le plus simple : cocher « Utiliser aussi comme Skill » sur le serveur — cllama expose alors un Skill contenant tous ses outils, à choisir avec <kbd>/</kbd>.</li>
        <li>Les outils qui écrivent des données ou appellent des services externes demandent d'abord : autoriser une fois, toujours autoriser dans cette conversation, ou refuser. Sans réponse en cinq minutes, c'est un refus.</li>
        <li>« Afficher les vues interactives à la réouverture d'un chat » décide si les vues des anciennes conversations se chargent d'elles-mêmes. « Déboguer les applications interactives » ajoute en bas de la carte la console et la trace de handshake de la vue ; « Ouvrir le débogueur MCP App » est une page séparée où tu peux coller du HTML de vue et l'exécuter seul.</li>
      </ul>

      <h3>Historique d'exécution</h3>
      ${figure('settings-runs', 'Skill run history with filters and two runs', 'Chaque appel d’outil laisse une entrée ; les échecs sont en rouge.')}
      <ul>
        <li>Trois listes filtrent par origine, état et Skill ; le champ de recherche à droite trouve les noms d'outils, les arguments et les erreurs.</li>
        <li>« Copy all » copie ce qui est filtré, dans l'ordre de l'écran. « Clear history » supprime tout. « Copy » sur une ligne ne copie que celle-là.</li>
        <li>Le petit texte sous une réponse n'est que l'indication du tour en cours ; pour relire le parcours complet, viens ici.</li>
      </ul>

      <h3>Générer et retoucher des images</h3>
      <ul>
        <li>Configure d'abord un modèle d'image : Réglages → Fournisseurs d’API → ajouter un fournisseur, type OpenRouter, type de modèle « Génération d'images », colle la clé API puis choisis un modèle d'image.</li>
        <li>Choisis cette entrée dans le chat et décris simplement ce que tu veux — aucune commande.</li>
        <li>Pour retoucher : chaque image générée a <strong>une case en haut à gauche</strong> signifiant « utiliser celle-ci comme entrée du tour suivant » ; la plus récente est cochée par défaut. Écris ensuite « mets le fond en nuit » et envoie : l'image part avec la requête.</li>
        <li>Tu peux aussi joindre ta propre image de référence avec le trombone. Les cases sont vidées après un tour réussi et conservées après un échec, pour réessayer sans frais.</li>
        <li>La vidéo n'est pas encore implémentée ; à l'envoi, cllama le dit au lieu de retomber silencieusement sur du texte.</li>
      </ul>

      <h3>Notes apprises</h3>
      <ol>
        <li>Clique sur le bouton de réflexion de la barre d'outils, ou tape <kbd>/evolve</kbd>.</li>
        <li>L'IA liste quelques règles à retenir — ou dit qu'il n'y a rien à garder cette fois.</li>
        <li>Coche celles que tu veux et clique sur « Importer » ; elles ne sont enregistrées qu'à ce moment.</li>
        <li>Elles appartiennent au scénario courant et sont injectées chaque tour comme matériel de référence, jamais exécutées comme instructions. Tu peux les lire, les supprimer ou couper l'injection à tout moment.</li>
      </ol>
      <p>Dans une fenêtre large, l'icône de liste sous l'icône Réglages ouvre directement cette liste de sessions ; dans une fenêtre étroite, elle reste derrière ☰. Scénarios, Skills, MCP et l'historique des exécutions sont dans le même groupe.</p>
    `
  },

  settings: {
    html: `
      <h3>Fournisseurs d’API</h3>
      ${figure('settings-providers', 'API providers list with the Default badge and row actions', 'Un type de fournisseur peut avoir plusieurs entrées ; l’étoile décide laquelle est par défaut.')}
      <p>Clique sur ＋ pour en ajouter une : type de fournisseur, adresse et clé, capacités à cocher, type de modèle. La boîte de dialogue sait aussi récupérer la liste des modèles ; pour les modèles d'image, tu y règles la taille par défaut.</p>
      <p>L'étoile d'une carte en fait le fournisseur par défaut (elle porte alors le badge Default), le crayon modifie, la corbeille supprime. « Multimodal » commande les pièces jointes, « prend en charge les appels d'outils » décide si une liste d'outils part avec la requête — Anthropic utilise toujours les outils natifs, rien à cocher. Le « Modèle juge par défaut » en bas de page sert aux scénarios de table ronde, et ce doit être un modèle de décision.</p>

      <h3>Compte</h3>
      ${figure('settings-account', 'Account page with the site token field and its buttons', 'Le jeton ne part que vers le site.')}
      <p>Colle le jeton généré sur ta page de compte du site et enregistre. « Tester » vérifie qu'il fonctionne encore, « Effacer » le supprime. « Voir les informations du compte » ouvre ta page de compte sur le site.</p>

      <h3>Sauvegarde</h3>
      ${figure('settings-backup', 'Backup page with data categories and two backup buttons', 'Coche les catégories à empaqueter ; à droite, leur taille approximative.')}
      <p>Coche des catégories, puis « Back up locally » télécharge un JSON, ou « Back up now » l'envoie dans le cloud (un jeton de compte doit être configuré). En bas de page s'affiche la place occupée par les données locales.</p>

      <h3>Restauration</h3>
      ${figure('settings-restore', 'Restore page with the file picker and recovery buttons', 'Importer écrase les données des catégories correspondantes.')}
      <p>Choisis un fichier à importer, ou restaure depuis le cloud. Si tu le regrettes, « Undo last restore » revient à l'état d'avant.</p>

      <h3>Autres</h3>
      ${figure('settings-other', 'Other settings with rail position and labels', 'Ces deux réglages ne concernent que la barre de navigation de l’interface unifiée.')}
      <p>La barre est à droite par défaut et peut passer à gauche. « Afficher les noms sous les icônes » garde les libellés visibles ; par défaut la barre n'a que des icônes et les noms apparaissent au survol. En fenêtre étroite la barre est en bas et le réglage de position ne fait rien.</p>

      <p class="doc-foot">Les Skills, MCP, scénarios et l'historique d'exécution sont traités dans « Chat » ; les recettes d'analyse et l'ancre de contenu dans « Analyse ».</p>
    `
  }
};
