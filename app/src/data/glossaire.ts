/**
 * « En clair » : explications des procédures et du vocabulaire parlementaires.
 * Rédigées une fois pour toutes (ce sont des règles stables de la Constitution et du
 * Règlement de l'Assemblée), neutres et sourcées. Trois niveaux : express, détaillé,
 * documents officiels.
 * Les explications propres à un événement précis (tel texte, telle réunion) sont générées
 * par l'IA à partir des données officielles : voir collecte/explications.mjs.
 */

export interface Source { titre: string; url: string }
export interface Notion {
  cle: string;
  titre: string;
  express: string;
  detail: string[];
  sources: Source[];
  /** Repère la notion dans un intitulé officiel. */
  motif: RegExp;
}

const S = {
  constitution: { titre: 'Constitution du 4 octobre 1958 (Conseil constitutionnel)', url: 'https://www.conseil-constitutionnel.fr/le-bloc-de-constitutionnalite/texte-integral-de-la-constitution-du-4-octobre-1958-en-vigueur' },
  loi: { titre: 'Vie-publique.fr : Quelles sont les étapes du vote d’une loi ?', url: 'https://www.vie-publique.fr/fiches/19521-quelles-sont-les-etapes-du-vote-dune-loi' },
  cmp: { titre: 'Vie-publique.fr : Qu’est-ce qu’une commission mixte paritaire ?', url: 'https://www.vie-publique.fr/fiches/292358-quest-ce-quune-commission-mixte-paritaire' },
  desaccord: { titre: 'Vie-publique.fr : Désaccord entre l’Assemblée et le Sénat, vote bloqué, 49.3, CMP', url: 'https://www.vie-publique.fr/fiches/19529-procedure-legislative-vote-bloque-493-cmp' },
  art493: { titre: 'Vie-publique.fr : Le recours à l’article 49.3', url: 'https://www.vie-publique.fr/fiches/19494-le-recours-larticle-493-de-la-constitution' },
  censure: { titre: 'Vie-publique.fr : Qu’est-ce qu’une motion de censure ?', url: 'https://www.vie-publique.fr/fiches/19523-quest-ce-quune-motion-de-censure-lassemblee-nationale' },
  censuresAN: { titre: 'Assemblée nationale : motions de censure et engagements de responsabilité', url: 'https://www.assemblee-nationale.fr/dyn/engagements_responsabilite-motions_censures/motions-de-censure' },
  f46: { titre: 'Assemblée nationale, fiche 46 : la procédure législative', url: 'https://www.assemblee-nationale.fr/dyn/contenu/telechargement/629113/file/Fiche%2046%20-%20Proc%C3%A9dure%20l%C3%A9gislative.pdf' },
  f64: { titre: 'Assemblée nationale, fiche 64 : la mise en cause de la responsabilité du Gouvernement', url: 'https://www.assemblee-nationale.fr/dyn/contenu/telechargement/629167/file/Fiche%2064%20-%20Responsabilit%C3%A9%20du%20Gouvernement.pdf' },
  f40: { titre: 'Assemblée nationale, fiche 40 : l’ordre du jour et la Conférence des présidents', url: 'https://www.assemblee-nationale.fr/dyn/contenu/telechargement/629095/file/Fiche%2040%20-%20Ordre%20du%20jour%20et%20Conf%C3%A9rence%20des%20pr%C3%A9sidents.pdf' },
  f50: { titre: 'Assemblée nationale, fiche 50 : la séance plénière', url: 'https://www.assemblee-nationale.fr/dyn/contenu/telechargement/629125/file/Fiche%2050%20-%20La%20s%C3%A9ance%20pl%C3%A9ni%C3%A8re.pdf' },
  f16: { titre: 'Assemblée nationale, fiche 16 : les commissions permanentes', url: 'https://www.assemblee-nationale.fr/dyn/contenu/telechargement/627148/file/Fiche%2016%20-%20Commissions%20permanentes.pdf' },
  derouleur: { titre: 'Assemblée nationale : dérouleur de la séance', url: 'https://www.assemblee-nationale.fr/dyn/seance-publique/derouleur' },
};

export const NOTIONS: Notion[] = [
  {
    cle: 'seance-publique', titre: 'La séance publique', motif: /s[ée]ance publique|\b(1re|2e|3e|premi[eè]re|deuxi[eè]me|troisi[eè]me) s[ée]ance\b/i,
    express: 'C’est la réunion de tous les députés dans l’hémicycle. C’est là que les textes sont débattus article par article et votés, ouverte au public et retransmise en vidéo.',
    detail: [
      'L’Assemblée siège en séance publique plusieurs jours par semaine, souvent le matin, l’après-midi et le soir. Chaque séance a son ordre du jour, fixé à l’avance par la Conférence des présidents.',
      'Un texte arrive en séance après son examen en commission. Les députés discutent d’abord du texte dans son ensemble (discussion générale), puis article par article avec les amendements, avant un vote sur l’ensemble.',
      'Les débats font l’objet d’un compte rendu intégral publié au Journal officiel.',
    ],
    sources: [S.f50, S.f40],
  },
  {
    cle: 'qag', titre: 'Les questions au Gouvernement', motif: /questions au gouvernement/i,
    express: 'Pendant une heure environ, des députés de chaque groupe interrogent les ministres sur l’actualité. C’est un moment de contrôle du Gouvernement, sans vote.',
    detail: [
      'La Constitution réserve au moins une séance par semaine aux questions des parlementaires (article 48). À l’Assemblée, les questions au Gouvernement ont lieu en général le mardi et le mercredi après-midi.',
      'Chaque groupe dispose d’un nombre de questions proportionné à sa taille, opposition comprise. Les questions et les réponses sont courtes, et il n’y a pas de vote.',
    ],
    sources: [S.constitution, S.f50],
  },
  {
    cle: 'questions-orales', titre: 'Les questions orales sans débat', motif: /questions orales sans d[ée]bat/i,
    express: 'Des députés posent à un ministre une question, souvent sur un sujet de leur circonscription. Le ministre répond, sans débat ni vote.',
    detail: ['C’est une autre forme de contrôle du Gouvernement que les questions au Gouvernement, plus technique et plus locale. Les questions sont déposées à l’avance.'],
    sources: [S.f50],
  },
  {
    cle: 'discussion-generale', titre: 'La discussion générale', motif: /discussion g[ée]n[ée]rale/i,
    express: 'C’est le premier temps du débat sur un texte : le Gouvernement, les rapporteurs puis un orateur par groupe présentent leur position sur l’ensemble du texte, avant l’examen des articles.',
    detail: [
      'Le ministre et le ou les rapporteurs de la commission parlent en premier, puis les orateurs inscrits par les groupes. Les temps de parole sont fixés à l’avance.',
      'La discussion générale ne donne lieu à aucun vote. Elle permet de connaître les arguments de chacun avant l’examen détaillé.',
    ],
    sources: [S.f50, S.derouleur],
  },
  {
    cle: 'discussion-articles', titre: 'La discussion des articles', motif: /discussion des articles|\barticle (premier|\d+)/i,
    express: 'Les députés examinent le texte article par article. Pour chaque article, ils débattent et votent d’abord les amendements, puis l’article lui-même.',
    detail: ['Un amendement peut modifier, ajouter ou supprimer une disposition. Un article supprimé disparaît du texte transmis à l’autre assemblée. Une fois tous les articles examinés, le texte est voté dans son ensemble.'],
    sources: [S.f50, S.loi],
  },
  {
    cle: 'amendement', titre: 'L’amendement', motif: /amendement/i,
    express: 'Une proposition de modification d’un texte en discussion, déposée par un député, une commission ou le Gouvernement. Il est adopté ou rejeté par un vote.',
    detail: [
      'Les amendements sont d’abord examinés en commission, puis de nouveau en séance. Ils peuvent être déclarés irrecevables, par exemple s’ils créent une dépense publique (article 40 de la Constitution) ou s’ils n’ont pas de lien avec le texte (article 45).',
      'Un sous-amendement modifie un amendement. Des amendements identiques, déposés par plusieurs députés, sont discutés ensemble.',
    ],
    sources: [S.constitution, S.f46],
  },
  {
    cle: 'article-40', titre: 'L’irrecevabilité financière (article 40)', motif: /article 40|irrecevab/i,
    express: 'Un amendement de député ne peut pas diminuer les ressources publiques ni créer ou augmenter une dépense publique. S’il le fait, il est déclaré irrecevable et n’est pas discuté.',
    detail: ['Cette règle de la Constitution s’applique aux propositions des parlementaires, pas à celles du Gouvernement. Elle est contrôlée à l’Assemblée par le président de la commission des finances.'],
    sources: [S.constitution],
  },
  {
    cle: 'article-45', titre: 'Le lien avec le texte (article 45)', motif: /article 45|cavalier/i,
    express: 'Un amendement doit avoir un lien, même indirect, avec le texte en discussion. Sinon, c’est un « cavalier législatif » : il est écarté ou censuré par le Conseil constitutionnel.',
    detail: ['Le même article 45 de la Constitution organise aussi la navette entre l’Assemblée et le Sénat et la commission mixte paritaire.'],
    sources: [S.constitution],
  },
  {
    cle: 'explications-vote', titre: 'Les explications de vote', motif: /explications? de vote/i,
    express: 'Juste avant un vote important, un orateur par groupe explique comment son groupe va voter et pourquoi.',
    detail: ['Elles précèdent souvent les votes solennels. Ce sont des déclarations officielles des groupes, consignées au compte rendu.'],
    sources: [S.f50],
  },
  {
    cle: 'vote-solennel', titre: 'Le vote solennel', motif: /vote solennel|scrutin solennel|vote par scrutin public sur l.ensemble/i,
    express: 'Un vote sur l’ensemble d’un texte important, organisé à une date et une heure annoncées à l’avance pour que tous les députés puissent y participer. Chaque vote est nominatif et publié.',
    detail: ['La Conférence des présidents décide qu’un texte fera l’objet d’un vote solennel. Il a souvent lieu le mardi après les questions au Gouvernement, après les explications de vote des groupes.'],
    sources: [S.f50, S.f40],
  },
  {
    cle: 'scrutin-public', titre: 'Le scrutin public', motif: /scrutin public/i,
    express: 'Un vote où le choix de chaque député (pour, contre, abstention) est enregistré et publié. Les autres votes se font à main levée, sans trace nominative.',
    detail: [
      'Un scrutin public peut être demandé par un président de groupe, une commission ou le Gouvernement. Les résultats indiquent le nombre de votants, de suffrages exprimés et la position de chaque député.',
      'Un député qui ne figure pas dans la liste n’a pas voté à ce scrutin : cela ne veut pas dire qu’il était absent de l’Assemblée (il peut siéger en commission ou être en circonscription). Un député peut aussi voter par délégation pour un collègue, dans des cas limités.',
    ],
    sources: [S.f50],
  },
  {
    cle: 'motion-rejet', titre: 'La motion de rejet préalable', motif: /motion de rejet/i,
    express: 'Avant l’examen des articles, des députés peuvent proposer de rejeter tout le texte d’emblée. Si la motion est adoptée, le texte est rejeté sans être examiné en détail.',
    detail: ['Elle est défendue par un orateur, généralement de l’opposition, en début de discussion. Son adoption met fin à l’examen du texte par l’Assemblée à cette étape ; la suite dépend du moment de la navette (le texte peut par exemple être transmis au Sénat ou soumis à une commission mixte paritaire).'],
    sources: [S.f50, S.loi],
  },
  {
    cle: '49-3', titre: 'L’article 49.3', motif: /49[.,-]?\s?3|49, alin[ée]a 3|engag\w+ (de )?(la )?responsabilit/i,
    express: 'Le Premier ministre peut faire adopter un texte sans vote des députés. En contrepartie, les députés peuvent déposer une motion de censure : si elle est votée, le Gouvernement tombe et le texte est rejeté.',
    detail: [
      'Après une délibération du Conseil des ministres, le Premier ministre « engage la responsabilité » du Gouvernement sur un texte. Le débat s’arrête et le texte est considéré comme adopté, sauf si une motion de censure est déposée dans les 24 heures puis votée.',
      'Depuis la révision constitutionnelle de 2008, le 49.3 peut être utilisé sans limite pour les budgets de l’État et de la Sécurité sociale, et pour un seul autre texte par session.',
      'La motion de censure doit être signée par au moins un dixième des députés, et elle ne peut être votée que 48 heures après son dépôt. Elle n’est adoptée que si une majorité absolue des membres de l’Assemblée (289 députés quand les 577 sièges sont pourvus, un peu moins quand des sièges sont vacants : 288 avec 574 députés en exercice) la vote.',
    ],
    sources: [S.constitution, S.art493, S.f64],
  },
  {
    cle: 'motion-censure', titre: 'La motion de censure', motif: /motion de censure|censure/i,
    express: 'Les députés peuvent renverser le Gouvernement en votant une motion de censure. Il faut la majorité absolue des membres de l’Assemblée, soit 289 voix quand les 577 sièges sont pourvus ; le seuil baisse quand des sièges sont vacants.',
    detail: [
      'Une motion de censure peut être déposée à l’initiative des députés (article 49, alinéa 2) ou en réponse à un 49.3 (article 49, alinéa 3). Elle doit être signée par au moins un dixième des députés et le vote a lieu au moins 48 heures après le dépôt.',
      'Seuls les votes pour la censure sont comptés. Si elle est adoptée, le Premier ministre doit remettre la démission du Gouvernement au Président de la République.',
      'Un député ne peut signer que trois motions de censure « spontanées » par session ordinaire, et une de plus par session extraordinaire ; cette limite ne s’applique pas aux motions déposées après un 49.3.',
    ],
    sources: [S.constitution, S.censure, S.f64, S.censuresAN],
  },
  {
    cle: 'declaration-gouvernement', titre: 'La déclaration du Gouvernement (article 50-1)', motif: /article 50-1|\b50-1\b|d[ée]claration du gouvernement suivie d.un d[ée]bat/i,
    express: 'Le Gouvernement s’exprime devant l’Assemblée sur un sujet précis, suivi d’un débat. Il peut demander un vote, mais ce vote n’engage pas sa responsabilité.',
    detail: ['Contrairement au 49.3 ou à la question de confiance, un vote négatif après une déclaration de l’article 50-1 n’oblige pas le Gouvernement à démissionner.'],
    sources: [S.constitution, S.f64],
  },
  {
    cle: 'cmp', titre: 'La commission mixte paritaire (CMP)', motif: /commission mixte paritaire|\bCMP\b|mixe paritaire/i,
    express: 'Quand l’Assemblée et le Sénat ont voté des versions différentes d’un texte, 7 députés et 7 sénateurs se réunissent pour chercher un texte de compromis.',
    detail: [
      'Elle est convoquée par le Premier ministre, ou pour une proposition de loi par les présidents des deux assemblées, après deux lectures dans chaque assemblée, ou une seule si la procédure accélérée a été engagée (article 45 de la Constitution).',
      'Sa composition reflète les groupes politiques de chaque assemblée. Elle ne porte que sur les dispositions encore en désaccord.',
      'En cas d’accord, le texte commun est soumis au vote des deux assemblées ; les amendements n’y sont alors possibles qu’avec l’accord du Gouvernement. En cas d’échec, le texte repart en « nouvelle lecture » dans chaque assemblée, puis le Gouvernement peut demander à l’Assemblée nationale de statuer définitivement.',
    ],
    sources: [S.constitution, S.cmp, S.desaccord],
  },
  {
    cle: 'bureau-cmp', titre: 'La nomination du bureau d’une CMP', motif: /bureau de la commission mixte|nomination du bureau/i,
    express: 'C’est la première étape d’une CMP : ses membres désignent un président, un vice-président et deux rapporteurs (un député et un sénateur) avant de commencer à travailler.',
    detail: [
      'Le président et le vice-président viennent l’un de l’Assemblée, l’autre du Sénat. Chaque assemblée désigne aussi son rapporteur, en principe celui qui a suivi le texte dans sa commission.',
      'Les membres examinent ensuite les articles en désaccord et votent. S’ils s’accordent, un texte commun est proposé aux deux assemblées ; sinon, la CMP constate son échec.',
    ],
    sources: [S.cmp],
  },
  {
    cle: 'navette', titre: 'La navette parlementaire', motif: /navette|adopt[ée]e? par le s[ée]nat|transmis au s[ée]nat/i,
    express: 'Un texte fait des allers-retours entre l’Assemblée et le Sénat jusqu’à ce que les deux votent exactement la même version. C’est alors seulement qu’il devient une loi.',
    detail: ['À chaque passage, seuls les articles sur lesquels les deux assemblées ne sont pas d’accord restent en discussion. En cas de désaccord persistant, une commission mixte paritaire peut être réunie.'],
    sources: [S.loi, S.f46],
  },
  {
    cle: 'lecture', titre: 'Les lectures d’un texte', motif: /premi[eè]re lecture|deuxi[eè]me lecture|nouvelle lecture|lecture d[ée]finitive/i,
    express: 'Une « lecture », c’est l’examen complet d’un texte par une assemblée. Première lecture, deuxième lecture, puis, après une CMP sans accord, nouvelle lecture et lecture définitive.',
    detail: [
      'Nouvelle lecture : après l’échec d’une CMP, chaque assemblée réexamine le texte.',
      'Lecture définitive : le Gouvernement demande à l’Assemblée nationale de trancher. Elle reprend soit le texte élaboré par la CMP, soit le dernier texte qu’elle a voté, éventuellement modifié par des amendements adoptés par le Sénat.',
    ],
    sources: [S.constitution, S.loi, S.desaccord],
  },
  {
    cle: 'procedure-acceleree', titre: 'La procédure accélérée', motif: /proc[ée]dure acc[ée]l[ée]r[ée]e/i,
    express: 'Le Gouvernement peut décider qu’un texte n’aura qu’une seule lecture dans chaque assemblée avant de pouvoir réunir une commission mixte paritaire.',
    detail: ['Les délais entre le dépôt et l’examen en séance sont aussi réduits. Les Conférences des présidents des deux assemblées peuvent s’y opposer conjointement.'],
    sources: [S.constitution, S.loi],
  },
  {
    cle: 'commission', titre: 'Les commissions permanentes', motif: /commission (des |de la |du )/i,
    express: 'Avant la séance, chaque texte est examiné par une commission spécialisée (lois, finances, affaires sociales…). Elle l’amende et adopte le texte qui sera discuté en séance.',
    detail: [
      'L’Assemblée compte huit commissions permanentes, chacune compétente pour un domaine. Chaque député est membre d’une commission.',
      'La commission « saisie au fond » est responsable du texte ; d’autres peuvent être « saisies pour avis » sur certains articles. Les commissions organisent aussi des auditions et contrôlent l’action du Gouvernement.',
    ],
    sources: [S.f46],
  },
  {
    cle: 'rapporteur', titre: 'Le rapporteur', motif: /rapporteur|rapporteure/i,
    express: 'Le député chargé par la commission d’étudier un texte en détail, de proposer des modifications et de présenter l’avis de la commission en séance.',
    detail: ['Il rédige un rapport public. En séance, il donne l’avis de la commission sur chaque amendement, avant le ministre.'],
    sources: [S.f46],
  },
  {
    cle: 'audition', titre: 'L’audition', motif: /audition/i,
    express: 'La commission invite une personne (ministre, responsable d’administration, expert, dirigeant) pour l’interroger. Il n’y a pas de vote.',
    detail: ['Les auditions servent à s’informer avant d’examiner un texte, ou à contrôler l’action du Gouvernement. Elles sont souvent retransmises.'],
    sources: [S.f46],
  },
  {
    cle: 'nomination-personnalite', titre: 'L’avis sur une nomination (article 13)', motif: /propos[ée]e? aux fonctions|article 13/i,
    express: 'Pour certains postes importants, le candidat proposé par le Président de la République est auditionné par les commissions, qui votent. La nomination est bloquée si 3/5 des suffrages exprimés dans les deux commissions sont contre.',
    detail: ['La liste des emplois concernés est fixée par la loi. Le vote a lieu à bulletin secret, après une audition publique.'],
    sources: [S.constitution],
  },
  {
    cle: 'plf', titre: 'Le projet de loi de finances (budget de l’État)', motif: /loi de finances|\bPLF\b/i,
    express: 'Le budget de l’État pour l’année suivante : recettes (impôts) et dépenses. Le Parlement dispose de 70 jours pour l’examiner, en commençant par l’Assemblée.',
    detail: [
      'La première partie fixe les recettes et l’équilibre, la seconde les dépenses par mission. L’Assemblée dispose de 40 jours en première lecture (article 47 de la Constitution).',
      'Si le Parlement ne s’est pas prononcé dans le délai, le budget peut être mis en vigueur par ordonnance. S’il n’est pas adopté à temps, une « loi spéciale » permet de continuer à percevoir les impôts.',
    ],
    sources: [S.constitution],
  },
  {
    cle: 'plfss', titre: 'Le projet de loi de financement de la sécurité sociale', motif: /financement de la s[ée]curit[ée] sociale|\bPLFSS\b/i,
    express: 'Le budget de la Sécurité sociale (santé, retraites, famille…) pour l’année suivante. Le Parlement dispose de 50 jours pour l’examiner.',
    detail: ['L’Assemblée l’examine en premier et dispose de 20 jours en première lecture (article 47-1 de la Constitution). Le Gouvernement peut y recourir au 49.3 sans limite de nombre.'],
    sources: [S.constitution],
  },
  {
    cle: 'plf-plfss', titre: 'PLF ou PLFSS : quelle différence ?', motif: /\bPLF\b.*\bPLFSS\b|\bPLFSS\b.*\bPLF\b|diff[ée]rence.*(PLF|budget)/i,
    express: 'Chaque automne, le Parlement vote deux budgets distincts. Le PLF est le budget de l’État (impôts, dépenses des ministères). Le PLFSS est le budget de la Sécurité sociale (santé, retraites, famille, autonomie).',
    detail: [
      'Projet de loi de finances (PLF) : il fixe les recettes de l’État, comme l’impôt sur le revenu ou la TVA, et ses dépenses : éducation, défense, justice… Le Parlement dispose de 70 jours pour l’adopter (article 47 de la Constitution).',
      'Projet de loi de financement de la sécurité sociale (PLFSS) : il fixe les recettes de la Sécurité sociale, comme les cotisations et la CSG, et ses objectifs de dépenses : remboursements de soins, pensions de retraite, allocations familiales… Le Parlement dispose de 50 jours (article 47-1).',
      'Les deux textes sont examinés d’abord par l’Assemblée nationale, en même temps, à l’automne. Ils sont découpés en parties : celle des recettes doit être adoptée avant celle des dépenses. C’est pourquoi le Gouvernement peut engager sa responsabilité (49.3) plusieurs fois sur un même budget, une fois par partie.',
      'Le recours au 49.3 n’est pas limité en nombre pour ces deux textes, alors qu’il ne peut être utilisé que pour un seul autre texte par session.',
    ],
    sources: [S.constitution, S.art493],
  },
  {
    cle: 'loi-speciale', titre: 'La loi spéciale', motif: /loi sp[ée]ciale/i,
    express: 'Si le budget n’est pas voté à temps, une loi spéciale autorise l’État à continuer de percevoir les impôts existants en attendant un budget complet.',
    detail: ['Elle ne contient pas de mesures nouvelles. Les dépenses sont alors limitées au strict nécessaire, par décret, jusqu’à l’adoption d’une loi de finances.'],
    sources: [S.constitution],
  },
  {
    cle: 'conseil-constitutionnel', titre: 'La saisine du Conseil constitutionnel', motif: /conseil constitutionnel|saisine/i,
    express: 'Avant la promulgation, une loi peut être soumise au Conseil constitutionnel, qui vérifie qu’elle respecte la Constitution et peut en censurer tout ou partie.',
    detail: ['Il peut être saisi par le Président de la République, le Premier ministre, les présidents des deux assemblées, ou 60 députés ou 60 sénateurs. Il statue en un mois, ou huit jours en cas d’urgence.'],
    sources: [S.constitution],
  },
  {
    cle: 'promulgation', titre: 'La promulgation', motif: /promulg/i,
    express: 'Une fois adoptée définitivement (et après une éventuelle décision du Conseil constitutionnel), la loi est signée par le Président de la République et publiée au Journal officiel.',
    detail: ['Le Président dispose de 15 jours. Beaucoup de mesures nécessitent ensuite des décrets d’application pour entrer réellement en vigueur.'],
    sources: [S.constitution, S.f46],
  },
  {
    cle: 'projet-proposition', titre: 'Projet ou proposition de loi ?', motif: /projet de loi|proposition de loi/i,
    express: 'Un projet de loi vient du Gouvernement ; une proposition de loi vient d’un ou plusieurs parlementaires. Les deux suivent ensuite le même parcours.',
    detail: ['Un projet de loi est délibéré en Conseil des ministres après avis du Conseil d’État. Une proposition de loi peut aussi être soumise pour avis au Conseil d’État, à la demande du président de l’assemblée.'],
    sources: [S.loi, S.f46],
  },
  {
    cle: 'suspension', titre: 'La suspension de séance', motif: /suspen/i,
    express: 'La séance est interrompue quelques minutes ou plus longtemps, puis reprend. Elle peut être demandée par un groupe ou par le Gouvernement, ou décidée par la présidence.',
    detail: ['Les suspensions servent par exemple à réunir un groupe avant un vote ou à préparer un amendement. L’heure de reprise est annoncée quand elle est connue.'],
    sources: [S.f50],
  },
  {
    cle: 'ordre-du-jour', titre: 'L’ordre du jour', motif: /ordre du jour|conf[ée]rence des pr[ée]sidents/i,
    express: 'La liste des textes et débats prévus en séance. Il est fixé chaque semaine par la Conférence des présidents et peut évoluer.',
    detail: [
      'Il est partagé entre le Gouvernement (deux semaines sur quatre), le contrôle de l’action du Gouvernement et l’Assemblée elle-même ; au moins un jour par mois est réservé aux groupes d’opposition et minoritaires (en pratique, une « niche » presque chaque jeudi).',
      'Le Gouvernement peut modifier l’ordre du jour des semaines qui lui sont réservées. Le programme des semaines à venir est publié dans la « feuille verte », et le déroulé précis de la séance dans le « dérouleur » (anciennement feuille jaune).',
    ],
    sources: [S.f40, S.derouleur],
  },
  {
    cle: 'journee-reservee', titre: 'La journée réservée d’un groupe', motif: /journ[ée]e r[ée]serv[ée]e|niche/i,
    express: 'Un jour de séance où c’est un groupe d’opposition ou minoritaire, et non le Gouvernement, qui choisit les textes examinés (on parle aussi de « niche parlementaire »).',
    detail: [
      'La Constitution (article 48, alinéa 5) garantit au moins un jour de séance par mois aux groupes d’opposition et minoritaires. En pratique, l’Assemblée en accorde un à chacun de ces groupes au cours de chaque session : avec une dizaine de groupes concernés, les niches se succèdent souvent chaque jeudi, à tour de rôle.',
      'Le temps est limité à la journée : les textes non terminés à minuit ne sont pas votés ce jour-là.',
    ],
    sources: [S.constitution, S.f40],
  },
  {
    cle: 'composition-commissions', titre: 'Qui siège dans quelle commission ?', motif: /composition des commissions|si[ée]ger (dans|en) commission/i,
    express: 'Chaque député est membre d’une seule commission permanente. Les sièges sont répartis entre les groupes politiques à la proportionnelle de leurs effectifs, et chaque groupe désigne ses membres.',
    detail: [
      'L’Assemblée nomme les membres des commissions permanentes à la représentation proportionnelle des groupes, sur proposition des présidents de groupe. Un groupe de 100 députés obtient donc environ deux fois plus de sièges qu’un groupe de 50.',
      'À l’intérieur de son groupe, le choix d’un député tient à ses compétences, à ses souhaits et aux équilibres internes : il n’y a pas d’examen ni de vote individuel.',
      'Chaque commission élit ensuite son président et son bureau. Les députés peuvent changer de commission en cours de mandat, toujours dans le quota de leur groupe.',
    ],
    sources: [S.f16, S.constitution],
  },
  {
    cle: 'amendement-tombe', titre: 'Pourquoi un amendement « tombe »', motif: /amendements? tomb[ée]s?|\btombe\b/i,
    express: 'Un amendement « tombe » quand il ne peut plus être mis aux voix parce qu’une décision prise juste avant l’a rendu sans objet.',
    detail: [
      'Exemple : si l’Assemblée supprime un article, tous les amendements qui proposaient de le modifier tombent. De même, quand un amendement qui réécrit tout un alinéa est adopté, les amendements qui portaient sur ce même alinéa tombent.',
      'Un amendement qui tombe n’a donc été ni adopté ni rejeté : il n’a pas été voté.',
      'C’est différent d’un amendement « non soutenu » (aucun de ses auteurs n’est présent pour le défendre) ou « irrecevable » (écarté avant la discussion, par exemple parce qu’il crée une dépense : article 40).',
    ],
    sources: [S.f50, S.f46],
  },
  {
    cle: 'texte-rejete', titre: 'Quand un texte est rejeté', motif: /texte (est )?rejet[ée]|rejet d.un texte/i,
    express: 'Si l’Assemblée rejette un texte, il n’est pas adopté par elle, mais la procédure n’est pas toujours terminée : tout dépend de l’origine du texte et de l’étape.',
    detail: [
      'En première lecture, un projet de loi rejeté par l’Assemblée peut tout de même être transmis au Sénat, qui l’examine dans la version initiale du Gouvernement : la navette continue.',
      'Une proposition de loi rejetée en première lecture à l’Assemblée s’arrête en pratique, sauf si ses auteurs la redéposent.',
      'Si une motion de rejet préalable est adoptée, le texte est rejeté sans examen des articles. Après l’échec d’une commission mixte paritaire, le Gouvernement peut demander à l’Assemblée de statuer définitivement : dans ce cas un rejet met fin au texte.',
    ],
    sources: [S.loi, S.desaccord, S.constitution],
  },
  {
    cle: 'vote-main-levee', titre: 'Le vote à main levée', motif: /main lev[ée]e/i,
    express: 'C’est le mode de vote le plus courant en séance : le président constate la majorité à vue d’œil. On connaît le résultat, mais pas le vote de chaque député.',
    detail: [
      'Le vote nominatif (scrutin public) n’a lieu que s’il est demandé par le Gouvernement, un président de groupe ou une commission, ou pour les votes solennels.',
      'Le résultat d’un vote à main levée figure dans le compte rendu de la séance, publié en général quelques jours plus tard.',
    ],
    sources: [S.f50],
  },
];

export const notion = (cle: string) => NOTIONS.find((n) => n.cle === cle);

/** Notions présentes dans un intitulé officiel, de la plus spécifique à la plus générale. */
export function notionsDans(texte: string, max = 3): Notion[] {
  const t = texte ?? '';
  const trouvees = NOTIONS.filter((n) => n.motif.test(t));
  // Les notions générales passent après les plus précises.
  const generales = new Set(['seance-publique', 'commission', 'projet-proposition', 'amendement', 'discussion-articles']);
  return [...trouvees.filter((n) => !generales.has(n.cle)), ...trouvees.filter((n) => generales.has(n.cle))].slice(0, max);
}

/**
 * Notions qui expliquent une réunion : d'abord sa nature (journée réservée, questions au
 * Gouvernement, vote solennel, CMP…), puis la procédure annoncée en tête de chaque point de
 * l'ordre du jour (« Discussion », « Explications de vote »…). Les titres des textes eux-mêmes
 * sont ignorés : « motion de censure constructive » dans un titre n'est pas une motion de censure.
 */
export function notionsReunion(e: { organe: string; objet: string; points?: string[]; genres?: string[]; reserveA?: string; videoTitre?: string }, titreDirect?: string): Notion[] {
  const cles: string[] = [];
  const tout = [e.objet, e.videoTitre ?? '', titreDirect ?? ''].join(' ');
  if (e.reserveA || /journ[ée]e r[ée]serv/i.test(tout)) cles.push('journee-reservee');
  const g = e.genres ?? [];
  if (g.includes('qag')) cles.push('qag');
  if (g.includes('vote-solennel')) cles.push('vote-solennel');
  if (g.includes('censure')) cles.push('motion-censure');
  if (g.includes('declaration')) cles.push('declaration-gouvernement');
  if (g.includes('cmp')) cles.push(/bureau/i.test(e.objet) ? 'bureau-cmp' : 'cmp');
  // Procédure en tête de chaque point, avant le titre du texte.
  const tetes = (e.points?.length ? e.points : [e.objet]).map((p) => p.split(/\s(?:de la|du|des|d’une|d'une|sur la|sur le)\s(?:proposition|projet|rapport)/i)[0]);
  for (const n of notionsDans(tetes.join(' '), 4)) cles.push(n.cle);
  if (/commission mixte paritaire/i.test(tout + (e.points ?? []).join(' '))) cles.push('cmp');
  if (/nouvelle lecture|lecture d[ée]finitive/i.test((e.points ?? []).join(' ') + e.objet)) cles.push('lecture');
  cles.push(e.organe === 'seance' ? 'seance-publique' : 'commission');
  return [...new Set(cles)].map((k) => notion(k)).filter((n): n is Notion => !!n).slice(0, 3);
}
