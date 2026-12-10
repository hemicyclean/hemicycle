// Serveur IA d'Hémicycle (Cloudflare Worker).
//
// Le téléphone n'a jamais la clé de l'API : il envoie la question ici, et ce serveur
// interroge Claude en lui donnant des OUTILS qui lisent les vraies données parlementaires
// (les mêmes fichiers que l'appli, et le même moteur de recherche). Claude doit appuyer chaque
// fait sur le résultat d'un outil et rendre une réponse structurée, avec ses sources.
//
// Variables (secrets Cloudflare) : ANTHROPIC_API_KEY ; facultatif : MODELE, LIMITE_HEURE.
import { comprendre, executer, votesDepute, LEGISLATURES } from '../app/src/data/moteur.ts';
import { NOTIONS } from '../app/src/data/glossaire.ts';
import { quandVote, etapesDuTexte } from '../app/src/data/parcours.ts';

const DONNEES = 'https://raw.githubusercontent.com/hemicyclean/hemicycle/donnees/';
const INDEX = 'https://raw.githubusercontent.com/hemicyclean/hemicycle/index/';
const MODELE_DEFAUT = 'claude-sonnet-5-5';
const MAX_TOURS = 6;

/* ---------- Lecture des données (mise en cache 10 min par le réseau Cloudflare) ---------- */
const memoire = new Map();
async function charger(url, ttl = 600) {
  const m = memoire.get(url);
  if (m && Date.now() - m.t < ttl * 1000) return m.v;
  const r = await fetch(url, { cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) { if (r.status === 404) return null; throw new Error(`Lecture impossible (${r.status}) : ${url}`); }
  const v = await r.json();
  memoire.set(url, { t: Date.now(), v });
  return v;
}
const donnees = () => charger(`${DONNEES}hemicycle.json`, 300);
const fichierBesoin = (b) => {
  if (b === 'dossiers') return `${INDEX}dossiers.json`;
  if (b === 'amendements') return `${DONNEES}index/amendements-adoptes.json`;
  const [k, v] = b.split(':');
  if (k === 'questions') return `${INDEX}questions/${v}.json`;
  if (k === 'scrutins') return v === '17' ? `${DONNEES}scrutins.json` : `${INDEX}${v}/scrutins.json`;
  if (k === 'votes') return `${DONNEES}votes/${v}.json`;
  return null;
};

async function sourcesPour(comp, data, profilDeps) {
  const src = { questions: {}, scrutins: {} };
  await Promise.all(comp.besoins.map(async (b) => {
    if (b === 'amendements-deputes') {
      src.amendementsDeputes = {};
      for (const id of comp.criteres.deputes.length ? comp.criteres.deputes : profilDeps) {
        const f = await charger(`${DONNEES}amendements/${id}.json`).catch(() => null);
        src.amendementsDeputes[id] = f ? { lignes: f.auteur ?? [], colonnes: f.colonnes, titres: f.titres } : null;
      }
      return;
    }
    const url = fichierBesoin(b); if (!url) return;
    const f = await charger(url).catch(() => null);
    const [k, v] = b.split(':');
    if (k === 'dossiers') src.dossiers = f;
    else if (k === 'amendements') src.amendements = f;
    else if (k === 'questions') src.questions[Number(v)] = f;
    else if (k === 'scrutins') src.scrutins[Number(v)] = f;
  }));
  if (Object.keys(src.questions).some((l) => Number(l) < 17)) src.acteurs = await charger(`${INDEX}acteurs.json`).catch(() => null);
  return src;
}

/* ---------- Outils mis à disposition de Claude ---------- */
const OUTILS = [
  {
    name: 'rechercher',
    description: 'Recherche dans les données officielles de l’Assemblée nationale (textes et dossiers législatifs des législatures XIV à XVII, scrutins publics, questions écrites, amendements adoptés de la législature en cours). Écris la demande en français, comme un citoyen : le moteur comprend le sujet, la période (« depuis 2024 », « même avant 2024 »), le statut (adoptés, rejetés, devenus des lois, non examinés, en discussion), le type (propositions de loi, projets de loi), un député nommé et le vote (« a voté contre »). Renvoie les résultats classés par pertinence, les totaux, la période couverte et les limites.',
    input_schema: { type: 'object', properties: { demande: { type: 'string' } }, required: ['demande'] },
  },
  {
    name: 'deputes',
    description: 'Députés en fonction : par nom, par commune, code postal, département, groupe ou commission. Renvoie identité, groupe, circonscription, commission, collaborateurs publiés et chiffres d’activité.',
    input_schema: { type: 'object', properties: { recherche: { type: 'string', description: 'Nom, commune, code postal, département, groupe ou commission.' } }, required: ['recherche'] },
  },
  {
    name: 'votes_depute',
    description: 'Votes d’un député en fonction lors des scrutins publics de la législature en cours (depuis juillet 2024).',
    input_schema: { type: 'object', properties: { depute_id: { type: 'string' }, position: { type: 'string', enum: ['P', 'C', 'A'] }, nature: { type: 'string', enum: ['ensemble', 'amendement', 'article', 'censure', 'motion'] }, depuis: { type: 'string', description: 'AAAA-MM-JJ' } }, required: ['depute_id'] },
  },
  {
    name: 'votes_scrutin',
    description: 'Détail d’un scrutin public : position de chaque groupe et, si disponible, liste nominative des députés pour, contre, abstention.',
    input_schema: { type: 'object', properties: { legislature: { type: 'integer' }, numero: { type: 'integer' } }, required: ['legislature', 'numero'] },
  },
  {
    name: 'texte',
    description: 'Fiche d’un dossier législatif (identifiant DLR…) : étapes franchies, étape en cours, calendrier officiel à venir, estimation de la date du vote, issue. Pour la législature en cours et les archives.',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'agenda',
    description: 'Réunions à venir (ordre du jour officiel publié, quelques semaines) : de la séance publique (organe « seance ») ou d’une commission (identifiant PO…, ou nom de la commission).',
    input_schema: { type: 'object', properties: { organe: { type: 'string' }, jours: { type: 'integer' } }, required: ['organe'] },
  },
  {
    name: 'notion',
    description: 'Fiche pédagogique vérifiée du guide d’Hémicycle sur une notion de procédure parlementaire, avec ses sources officielles. Clés disponibles : ' + NOTIONS.map((n) => n.cle).join(', '),
    input_schema: { type: 'object', properties: { cle: { type: 'string' } }, required: ['cle'] },
  },
  {
    name: 'repondre',
    description: 'Rend la réponse finale à l’utilisateur. À appeler une seule fois, en dernier.',
    input_schema: {
      type: 'object',
      properties: {
        resume: { type: 'string', description: 'La réponse directe en 1 à 3 phrases simples.' },
        blocs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['texte', 'liste', 'etapes', 'frise', 'chiffres', 'schema', 'resultats', 'incertitude'] },
              titre: { type: 'string' },
              contenu: { type: 'string', description: 'Pour « texte » et « incertitude ».' },
              elements: { type: 'array', items: { type: 'string' }, description: 'Pour « liste » et « etapes ».' },
              frise: { type: 'array', items: { type: 'object', properties: { date: { type: 'string' }, libelle: { type: 'string' }, detail: { type: 'string' } }, required: ['libelle'] } },
              chiffres: { type: 'array', items: { type: 'object', properties: { libelle: { type: 'string' }, valeur: { type: 'number' } }, required: ['libelle', 'valeur'] } },
              schema: { type: 'string', enum: ['cmp', '49-3', 'navette', 'censure'] },
              resultats: { type: 'array', items: { type: 'object', properties: { titre: { type: 'string' }, detail: { type: 'string' }, lien: { type: 'string', description: 'Lien interne fourni par un outil (/texte/…, /dossier/…, /scrutin/…, /depute/…, /amendement/…) ou adresse officielle https.' } }, required: ['titre'] } },
            },
            required: ['type'],
          },
        },
        nature: { type: 'string', enum: ['explication', 'faits', 'mixte'] },
        sources: { type: 'array', items: { type: 'object', properties: { titre: { type: 'string' }, url: { type: 'string' } }, required: ['titre', 'url'] } },
        notions: { type: 'array', items: { type: 'string' }, description: 'Clés des notions du guide utiles pour aller plus loin.' },
        relances: { type: 'array', items: { type: 'string' }, description: '2 ou 3 questions complémentaires possibles.' },
      },
      required: ['resume', 'blocs', 'sources'],
    },
  },
];

const court = (s, n = 160) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s);
const compacter = (els, n = 25) => els.slice(0, n).map((e) => ({ titre: court(e.titre, 180), detail: e.detail, date: e.date, statut: e.statut?.libelle, lien: e.externe ? e.lien : e.lien }));

async function executerOutil(nom, entree, ctx) {
  const data = ctx.data;
  if (nom === 'rechercher') {
    const comp = comprendre(String(entree.demande ?? ''), { data, profil: ctx.profil, communes: await charger(`${INDEX}communes.json`).catch(() => null), collaborateurs: await charger(`${INDEX}collaborateurs.json`).catch(() => null) });
    const i = comp.intention;
    const base = { compris: comp.compris, intention: i.type };
    if (i.type === 'votes-depute') {
      const [sc, vo] = await Promise.all([charger(`${DONNEES}scrutins.json`), charger(`${DONNEES}votes/${i.depute.id}.json`)]);
      const l = votesDepute(sc, vo?.votes ?? '', i.position, i.nature, comp.criteres.periode);
      return { ...base, depute: i.depute.nom, total: l.length, votes: compacter(l, 40), couverture: `scrutins publics depuis ${sc.du}` };
    }
    if (i.type === 'depute') return { ...base, depute: ficheDepute(i.depute, data) };
    if (i.type === 'lieu') return { ...base, lieu: i.lieu, deputes: i.deputes.map((d) => ficheDepute(d, data)) };
    if (i.type === 'collaborateur') return { ...base, collaborateur: i.nom, deputes: i.deputes.map((d) => ficheDepute(d, data)), source: 'Fiches des députés sur assemblee-nationale.fr' };
    if (i.type === 'commission') return { ...base, ...(await executerOutil('agenda', { organe: i.organe }, ctx)) };
    if (i.type === 'quand-vote') return { ...base, ...(await executerOutil('texte', { id: i.texte.id }, ctx)) };
    if (i.type === 'agenda') return { ...base, ...(await executerOutil('agenda', { organe: i.organe }, ctx)) };
    if (i.type === 'notion') return { ...base, notions: i.notions.map((n) => ({ cle: n.cle, titre: n.titre, express: n.express, detail: n.detail, sources: n.sources })) };
    const comp2 = i.type === 'recherche' ? comp : { ...comp, intention: { type: 'recherche' }, besoins: comp.besoins };
    const src = await sourcesPour(comp2, data, ctx.profil?.deputes ?? []);
    const r = executer(comp2, src, data);
    return { ...base, couverture: r.couverture, limites: r.limites, totaux: r.total, parIssue: r.parIssue, parAnnee: r.parAnnee, textes: compacter(r.textes), questions: compacter(r.questions), scrutins: compacter(r.scrutins), amendements: compacter(r.amendements) };
  }
  if (nom === 'deputes') {
    const q = String(entree.recherche ?? '');
    const comp = comprendre(/d[ée]put/i.test(q) ? q : `député de ${q}`, { data, communes: await charger(`${INDEX}communes.json`).catch(() => null) });
    let liste = comp.intention.type === 'lieu' ? comp.intention.deputes : comp.intention.type === 'depute' ? [comp.intention.depute] : [];
    if (!liste.length) {
      const n = q.toLowerCase();
      liste = data.deputes.filter((d) => [d.nom, d.circonscription, d.departement, data.groupes.find((g) => g.id === d.groupe)?.nom, data.groupes.find((g) => g.id === d.groupe)?.abrege, data.organes[d.commission]?.nom].some((x) => x && String(x).toLowerCase().includes(n))).slice(0, 40);
    }
    const collab = await charger(`${INDEX}collaborateurs.json`).catch(() => null);
    const resume = await charger(`${DONNEES}activite-resume.json`).catch(() => null);
    return { deputes: liste.slice(0, 40).map((d) => ({ ...ficheDepute(d, data), collaborateurs: collab?.parDepute?.[d.id] ?? [], activite: resume?.deputes?.[d.id] })) };
  }
  if (nom === 'votes_depute') {
    const [sc, vo] = await Promise.all([charger(`${DONNEES}scrutins.json`), charger(`${DONNEES}votes/${entree.depute_id}.json`)]);
    if (!vo) return { erreur: 'Député inconnu ou sans vote enregistré.' };
    const l = votesDepute(sc, vo.votes ?? '', entree.position, entree.nature, entree.depuis ? { du: entree.depuis, libelle: '' } : undefined);
    return { total: l.length, votes: compacter(l, 60), couverture: `scrutins publics du ${sc.du} au ${sc.au}` };
  }
  if (nom === 'votes_scrutin') {
    const leg = Number(entree.legislature); const n = Number(entree.numero);
    if (leg === 17) {
      const d = await charger(`${DONNEES}scrutins/${n}.json`);
      if (!d) return { erreur: 'Détail non publié dans Hémicycle', lien: `https://www.assemblee-nationale.fr/dyn/17/scrutins/${n}` };
      return { ...d, lien: `/scrutin/${n}` };
    }
    const [f, det, acteurs, organes] = await Promise.all([charger(`${INDEX}${leg}/scrutins.json`), charger(`${INDEX}${leg}/detail/${n}.json`), charger(`${INDEX}acteurs.json`), charger(`${INDEX}organes.json`)]);
    const l = f?.lignes.find((x) => x[1] === n);
    if (!l) return { erreur: 'Scrutin introuvable' };
    const nomG = (po) => organes?.[po]?.[1] ?? po;
    return {
      numero: n, legislature: leg, date: l[2], objet: l[3], resultat: l[5], pour: l[6], contre: l[7], abstention: l[8], dossier: l[10],
      groupes: (l[13] ?? []).map(([po, pos, p, c, a, m]) => ({ groupe: nomG(po), position: { P: 'pour', C: 'contre', A: 'abstention', N: 'non-votant' }[pos], pour: p, contre: c, abstention: a, membres: m })),
      nominatif: det ? Object.fromEntries(Object.entries(det).map(([po, d]) => [nomG(po), Object.fromEntries(Object.entries(d).map(([k, ids]) => [{ P: 'pour', C: 'contre', A: 'abstention', N: 'non-votant' }[k], ids.map((id) => acteurs?.[`PA${id}`] ?? `PA${id}`)]))])) : null,
      lien: `/archives/scrutin/${leg}/${n}`, officiel: `https://www.assemblee-nationale.fr/dyn/${leg}/scrutins/${n}`,
    };
  }
  if (nom === 'texte') {
    const t = data.textes.find((x) => x.id === entree.id);
    if (t) {
      const qv = quandVote(t, data);
      return { id: t.id, titre: t.titre, type: t.type, statut: t.statut, derniereEtape: t.derniereEtape, quandVote: qv, etapes: etapesDuTexte(t, data).map((e) => ({ libelle: e.libelle, etat: e.etat, date: e.date })), chronologie: (t.chronologie ?? []).slice(-12), lien: `/texte/${t.id}`, officiel: t.source };
    }
    const idx = await charger(`${INDEX}dossiers.json`);
    const l = idx?.lignes.find((x) => x[1] === entree.id);
    if (!l) return { erreur: 'Dossier introuvable' };
    return { id: l[1], legislature: l[0], titre: l[2], procedure: l[3], depot: l[4], issue: l[5], dateIssue: l[6], loi: l[7], lien: `/dossier/${l[1]}`, officiel: `https://www.assemblee-nationale.fr/dyn/${l[0]}/dossiers/${l[1]}`, senat: l[10] || undefined, legifrance: l[11] || undefined };
  }
  if (nom === 'agenda') {
    let org = String(entree.organe ?? 'seance');
    if (org !== 'seance' && !data.organes[org]) org = Object.entries(data.organes).find(([, o]) => `${o.nom} ${o.court ?? ''}`.toLowerCase().includes(org.toLowerCase()))?.[0] ?? org;
    const fin = new Date(Date.parse(data.aujourdhui) + (Number(entree.jours) || 21) * 864e5).toISOString().slice(0, 10);
    const r = data.agenda.filter((x) => x.organe === org && x.date >= data.aujourdhui && x.date <= fin && x.etat !== 'annulee').slice(0, 25);
    return { organe: data.organes[org]?.nom ?? org, du: data.aujourdhui, au: fin, reunions: r.map((x) => ({ date: x.date, heure: x.heure, objet: court(x.objet, 220), points: (x.points ?? []).slice(0, 8), etat: x.etat, lien: x.uid ? `/reunion/${x.uid}` : undefined })), note: 'L’ordre du jour officiel n’est publié que quelques semaines à l’avance.' };
  }
  if (nom === 'notion') {
    const n = NOTIONS.find((x) => x.cle === entree.cle);
    return n ? { cle: n.cle, titre: n.titre, express: n.express, detail: n.detail, sources: n.sources } : { erreur: 'Notion inconnue', disponibles: NOTIONS.map((x) => x.cle) };
  }
  return { erreur: 'Outil inconnu' };
}
function ficheDepute(d, data) {
  const g = data.groupes.find((x) => x.id === d.groupe);
  return { id: d.id, nom: d.nom, groupe: g?.nom, sigle: g?.abrege, circonscription: d.circonscription, commission: data.organes[d.commission]?.nom, qualite: d.qualiteCommission || undefined, depuis: d.depuis, lien: `/depute/${d.id}`, officiel: d.page };
}

/* ---------- Consignes ---------- */
function consignes(ctx) {
  const p = ctx.profil;
  const qui = p?.type === 'depute' ? 'un député, qui veut des réponses opérationnelles et précises'
    : p?.type === 'collaborateur' ? 'un collaborateur parlementaire, qui veut des réponses opérationnelles et précises'
    : 'un citoyen, sans connaissance particulière du Parlement : explique simplement, sans jargon, avec un exemple concret';
  const deps = (p?.deputes ?? []).map((id) => ctx.data.deputes.find((d) => d.id === id)).filter(Boolean);
  return `Tu es l’assistant d’Hémicycle, une application qui rend compréhensible le travail de l’Assemblée nationale française. Nous sommes le ${ctx.data.aujourdhui}. Tu réponds à ${qui}.
${deps.length ? `Ses députés (« mon député », « nos amendements ») : ${deps.map((d) => `${d.nom} (${d.id})`).join(', ')}.` : ''}

Règles absolues :
- Tout fait (texte, vote, date, résultat, chiffre, position d’un groupe ou d’un député) doit venir d’un résultat d’outil obtenu dans cette conversation. Si les outils ne le donnent pas, dis-le et explique pourquoi (donnée non publiée, hors période couverte…). N’invente jamais.
- Pour expliquer une procédure, appuie-toi d’abord sur l’outil « notion » ; tu peux compléter par tes connaissances générales du droit parlementaire, en le présentant comme une explication, sans chiffre ni date non vérifiés.
- Neutralité stricte : aucune opinion sur un texte, un parti, un député ; présente les positions des groupes telles qu’exprimées par leurs votes.
- Ne présente jamais une liste comme exhaustive : indique la période couverte et les limites renvoyées par les outils.
- Distingue les votes sur un amendement, sur un article et sur l’ensemble d’un texte. Un vote à main levée ne dit pas qui a voté quoi.
- Une estimation de date reste une estimation : dis-le.
- Termine toujours en appelant l’outil « repondre » : réponse directe d’abord, puis blocs (étapes, frise, chiffres, schéma, résultats cliquables avec les liens fournis par les outils), sources officielles (URL https), et un bloc « incertitude » s’il y a lieu. Français clair, phrases courtes.`;
}

/* ---------- Appel de Claude avec boucle d'outils ---------- */
async function repondre(corps, env) {
  const data = await donnees();
  const ctx = { data, profil: corps.profil ?? null };
  const historique = (corps.messages ?? []).slice(-8).filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!historique.length || historique[historique.length - 1].role !== 'user') throw new Error('Question manquante');
  const messages = [...historique];
  const utilises = [];
  for (let tour = 0; tour < MAX_TOURS; tour++) {
    const derniers = tour === MAX_TOURS - 1;
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.MODELE || MODELE_DEFAUT, max_tokens: 3000, system: consignes(ctx), tools: OUTILS, tool_choice: derniers ? { type: 'tool', name: 'repondre' } : { type: 'any' }, messages }),
    });
    if (!r.ok) throw new Error(`API Anthropic : ${r.status} ${(await r.text()).slice(0, 300)}`);
    const m = await r.json();
    messages.push({ role: 'assistant', content: m.content });
    const appels = m.content.filter((b) => b.type === 'tool_use');
    const final = appels.find((b) => b.name === 'repondre');
    if (final) return { reponse: final.input, outils: utilises, majLe: data.genereLe, modele: m.model };
    if (!appels.length) {
      const texte = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
      return { reponse: { resume: texte, blocs: [], sources: [] }, outils: utilises, majLe: data.genereLe, modele: m.model };
    }
    const resultats = [];
    for (const a of appels) {
      utilises.push({ outil: a.name, entree: a.input });
      let res;
      try { res = await executerOutil(a.name, a.input, ctx); } catch (e) { res = { erreur: String(e.message ?? e) }; }
      resultats.push({ type: 'tool_result', tool_use_id: a.id, content: JSON.stringify(res).slice(0, 60000) });
    }
    messages.push({ role: 'user', content: resultats });
  }
  throw new Error('Réponse incomplète');
}

/* ---------- Limitation et cache ---------- */
const compteurs = new Map();
function autorise(ip, limite) {
  const h = Math.floor(Date.now() / 3600e3);
  const k = `${ip}:${h}`;
  const n = (compteurs.get(k) ?? 0) + 1;
  compteurs.set(k, n);
  if (compteurs.size > 5000) compteurs.clear();
  return n <= limite;
}
async function empreinte(o) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(o)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'content-type' };
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });

export { executerOutil, OUTILS, consignes };
export default {
  async fetch(req, env, ctxW) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/etat') return json({ actif: !!env.ANTHROPIC_API_KEY, modele: env.MODELE || MODELE_DEFAUT });
    if (req.method !== 'POST' || url.pathname !== '/question') return json({ erreur: 'Adresse inconnue' }, 404);
    if (!env.ANTHROPIC_API_KEY) return json({ erreur: 'IA non configurée' }, 503);
    let corps;
    try { corps = await req.json(); } catch { return json({ erreur: 'Requête illisible' }, 400); }
    const premier = (corps.messages ?? []).length === 1;
    const cle = premier ? new Request(`https://cache.hemicycle/q/${await empreinte({ q: String(corps.messages[0].content).trim().toLowerCase(), p: corps.profil?.type ?? '', d: corps.profil?.deputes ?? [] })}`) : null;
    if (cle) { const c = await caches.default.match(cle); if (c) { const o = await c.json(); return json({ ...o, cache: true }); } }
    if (!autorise(req.headers.get('cf-connecting-ip') ?? 'x', Number(env.LIMITE_HEURE) || 30)) return json({ erreur: 'Trop de questions en une heure : réessayez un peu plus tard.' }, 429);
    try {
      const r = await repondre(corps, env);
      if (cle) ctxW.waitUntil(caches.default.put(cle, new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json', 'Cache-Control': 'max-age=21600' } })));
      return json(r);
    } catch (e) {
      return json({ erreur: String(e.message ?? e).slice(0, 300) }, 502);
    }
  },
};
