/**
 * Veille minute par minute d'Hémicycle (Cloudflare Workers, offre gratuite).
 *
 * Toutes les minutes, le serveur lit les deux sources officielles les plus rapides :
 *  - le dérouleur de la séance publié par l'Assemblée (49.3, motions de censure annoncées) ;
 *  - la page des scrutins publics (résultat des motions de censure, dans la minute du vote).
 * Il garde la liste des événements majeurs détectés, avec l'heure de première détection
 * et la source officielle, et la sert à l'appli (GET /alertes). Rien n'est inventé :
 * chaque alerte cite l'élément officiel qui l'a déclenchée.
 *
 * Stockage : une base clé-valeur Cloudflare (KV), écrite seulement quand quelque chose change
 * et toutes les 10 minutes pour l'état de santé (bien en dessous du quota gratuit).
 */
import { lireListeScrutins, PAGE_SCRUTINS } from '../app/src/data/lireScrutins.ts';
import { titreCourt } from '../app/src/data/titres.ts';
import { lireAnnonces, nomTexteVise } from '../app/src/data/annonces.ts';
import { lireActualiteMotions, liensDepotsMotions } from '../app/src/data/engagements.ts';

const DEROULEUR = 'https://www.assemblee-nationale.fr/local/derouleur/derouleur.json';
const ACTUALITES = 'https://www.assemblee-nationale.fr/dyn/actualites-accueil-hub';
const CONSERVATION_JOURS = 10;
const NOMBRES = { 2: 'Deux', 3: 'Trois', 4: 'Quatre', 5: 'Cinq' };
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export function jourEnClair(iso, auj) {
  if (iso === auj) return 'aujourd’hui';
  if (iso === decaler(auj, 1)) return 'demain';
  const [y, m, d] = iso.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d));
  return `${JOURS[dt.getUTCDay()]} ${d === 1 ? '1er' : d} ${MOIS[m - 1]}`;
}
const RE_493 = /49,?\s?(alin[ée]a|al\.)?\s?3|49\.3|engag\w* (la |sa )?responsabilit/i;
const liste = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const ENTETES = { 'user-agent': 'Hemicycle-veille/1.0 (+https://github.com/hemicyclean/hemicycle)', accept: '*/*' };

export function parisMaintenant(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, heure: `${Number(p.hour)}h${p.minute}` };
}
const decaler = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

/** Événements majeurs présents dans les sources officielles du moment. */
const NOM_BUDGET = { plf: 'budget de l’État', plfss: 'budget de la Sécurité sociale' };
export function detecter({ derouleur, scrutins, engagements = [] }, aujourdhui) {
  const out = [];
  // Engagements de responsabilité confirmés par l'actualité officielle de l'Assemblée (dépôts compris).
  for (const e of engagements) {
    if (e.engagement.date < decaler(aujourdhui, -2)) continue;
    const n = e.motions.length;
    out.push({ id: `engagement-${e.texte ?? 'texte'}-${e.engagement.date}-${e.partie.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`,
      gravite: 'majeure', date: e.engagement.date, lien: '/actualites', engagement: e, source: 'Assemblée nationale : actualité de la séance publique',
      titre: `49.3 sur le ${e.texte ? NOM_BUDGET[e.texte] : e.intitule} ${e.annee ?? ''}`.trim(),
      texte: `${n ? `${n} motion${n > 1 ? 's' : ''} de censure déposée${n > 1 ? 's' : ''}` : 'Aucune motion de censure déposée pour l’instant'}${e.examen ? `, vote annoncé ${jourEnClair(e.examen.date, aujourdhui)} à ${e.examen.heure.replace('h00', ' h')}` : ''}.` });
  }
  const couvert = (a) => engagements.some((e) => e.texte === a.texte && e.examen?.date === a.date);

  const r = derouleur?.racine;
  const jour = String(r?.jaune?.jaune_date_time ?? '').slice(0, 10);
  if (r && jour >= decaler(aujourdhui, -1)) {
    const phases = liste(r.contenu?.phase);
    // Le Gouvernement engage sa responsabilité pendant la séance (phase du dérouleur).
    for (const p of phases) {
      const textes = [p.phase_libelle ?? '', ...liste(p.ligne).flatMap((l) => [l.ligne_libelle_1 ?? '', l.ligne_libelle_2 ?? ''])];
      if (p.phase_type !== 'IS' && textes.some((t) => RE_493.test(t)) && !/motions? de censure/i.test(p.phase_libelle ?? '')) {
        const sur = titreCourt(String(p.phase_libelle ?? '').toLowerCase()).titre;
        out.push({ id: `493-${jour}-${sur}`, gravite: 'majeure', date: jour, lien: '/comprendre/49-3', source: 'Dérouleur officiel de la séance',
          titre: '49.3 : le Gouvernement engage sa responsabilité',
          texte: `Texte concerné : ${sur}. Il sera adopté sans vote, sauf si une motion de censure est votée.` });
      }
    }
    // Annonce de la prochaine séance : motions de censure inscrites (un bloc par recours au 49.3).
    for (const a of lireAnnonces(derouleur).filter((x) => !couvert(x))) {
      const nb = a.nombre > 1 ? `${NOMBRES[a.nombre] ?? a.nombre} motions de censure` : 'Une motion de censure';
      const quand = jourEnClair(a.date, aujourdhui);
      out.push({ id: `annonce-${a.cle}`, gravite: a.article === '49-3' ? 'majeure' : 'importante', date: a.date, lien: `/journee/${a.date}`, annonce: a,
        source: 'Dérouleur officiel : annonce de la prochaine séance',
        titre: `${nomTexteVise(a) ?? (a.article === '49-3' ? '49.3' : 'Censure')} : ${nb.toLowerCase()} annoncée${a.nombre > 1 ? 's' : ''} pour ${quand}`,
        texte: `${a.article === '49-3' ? `Le Gouvernement a engagé sa responsabilité (49.3)${a.objet ? ` sur ${a.objet.replace(/ du (projet de loi[^,]*?) pour \d{4}$/, ' du texte')}` : ''}. ` : ''}Examen annoncé${a.heure ? ` à la séance de ${a.heure}` : ''}, à confirmer par l’ordre du jour officiel. Il faut 289 voix pour renverser le Gouvernement.` });
    }
  }
  // Résultats des motions de censure (page officielle des scrutins).
  for (const x of scrutins ?? []) {
    if (x.date < decaler(aujourdhui, -1) || !/motion de censure/i.test(x.objet) || !x.resultat) continue;
    const auteur = x.objet.match(/par (.+?)(?: et \d+ (?:autres )?députés)?\.?$/i)?.[1] ?? '';
    const adoptee = /adopt/i.test(x.resultat);
    out.push({ id: `censure-${x.numero}`, gravite: adoptee ? 'majeure' : 'importante', date: x.date, lien: `/scrutin/${x.numero}`, source: `Scrutin public n° ${x.numero}`,
      titre: adoptee ? 'Motion de censure adoptée : le Gouvernement est renversé' : 'Motion de censure rejetée',
      texte: `${auteur ? `Motion de ${auteur} : ` : ''}${x.pour} voix pour, ${adoptee ? 'au moins' : 'moins que'} les 289 nécessaires.` });
  }
  return out;
}

async function lire(url, type) {
  const r = await fetch(url, { headers: ENTETES, cf: { cacheTtl: 0 } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return type === 'json' ? r.json() : r.text();
}

/** Une vérification complète : lit les sources, fusionne les alertes, écrit si besoin. */
export async function verifier(env, maintenant = new Date()) {
  const n = parisMaintenant(maintenant);
  const [der, scr] = await Promise.allSettled([lire(DEROULEUR, 'json'), lire(PAGE_SCRUTINS, 'text')]);
  const sources = {
    derouleur: der.status === 'fulfilled' ? 'ok' : `erreur : ${der.reason?.message ?? der.reason}`,
    scrutins: scr.status === 'fulfilled' ? 'ok' : `erreur : ${scr.reason?.message ?? scr.reason}`,
  };
  const scrutins = scr.status === 'fulfilled' ? lireListeScrutins(scr.value) : [];
  const precedent = await env.VEILLE.get('etat', 'json');
  sources.actualites = precedent?.sources?.actualites ?? 'pas encore lue';
  // Actualités officielles (dépôts de motions) : toutes les 5 minutes, ou si rien n'est encore connu.
  let engagements = (await env.VEILLE.get('engagements', 'json')) ?? [];
  if (maintenant.getUTCMinutes() % 5 === 0 || !engagements.length) {
    try {
      const hub = await lire(ACTUALITES, 'text');
      const lus = [];
      for (const url of liensDepotsMotions(hub).slice(0, 8)) { const e = lireActualiteMotions(await lire(url, 'text'), url); if (e) lus.push(e); }
      sources.actualites = 'ok';
      const sansHeure = (l) => JSON.stringify(l.map(({ recupereLe, ...e }) => e));
      const connus = new Map(engagements.map((e) => [e.url, e]));
      if (lus.length && sansHeure(lus) !== sansHeure(lus.map((e) => connus.get(e.url) ?? {}))) {
        // On garde aussi les engagements déjà connus qui ont quitté la page d'accueil des actualités.
        // recupereLe : heure à laquelle Hémicycle a lu l'information pour la première fois (jamais l'heure de l'événement).
        const parUrl = new Map(connus); for (const e of lus) parUrl.set(e.url, { ...e, recupereLe: connus.get(e.url)?.recupereLe ?? maintenant.toISOString() });
        engagements = [...parUrl.values()].filter((e) => e.engagement.date >= decaler(n.date, -60));
        await env.VEILLE.put('engagements', JSON.stringify(engagements));
      }
    } catch (e) { sources.actualites = `erreur : ${e?.message ?? e}`; }
  }
  const trouvees = detecter({ derouleur: der.status === 'fulfilled' ? der.value : null, scrutins, engagements }, n.date);

  const avant = (await env.VEILLE.get('alertes', 'json')) ?? [];
  const parId = new Map(avant.map((a) => [a.id, a]));
  let change = false;
  for (const a of trouvees) {
    const deja = parId.get(a.id);
    if (!deja) { parId.set(a.id, { ...a, detecteLe: maintenant.toISOString() }); change = true; }
    else if (deja.texte !== a.texte || deja.titre !== a.titre) { parId.set(a.id, { ...deja, ...a }); change = true; }
  }
  // Une annonce de séance à venir qui a disparu du dérouleur (remplacée, reportée) est retirée.
  if (der.status === 'fulfilled') for (const [id, a] of parId) if (/^(censure-)?annonce-/.test(id) && a.date >= n.date && !trouvees.some((t) => t.id === id)) { parId.delete(id); change = true; }
  const limite = decaler(n.date, -CONSERVATION_JOURS);
  for (const [id, a] of parId) if (a.date < limite) { parId.delete(id); change = true; }
  const alertes = [...parId.values()].sort((a, b) => (a.detecteLe < b.detecteLe ? 1 : -1));
  if (change) await env.VEILLE.put('alertes', JSON.stringify(alertes));

  const etat = { verifieLe: maintenant.toISOString(), sources, scrutinsLus: scrutins.length, dernierScrutin: scrutins[0] ? { numero: scrutins[0].numero, date: scrutins[0].date } : null, alertes: alertes.length };
  const sourcesChangent = JSON.stringify(precedent?.sources) !== JSON.stringify(sources);
  if (change || sourcesChangent || !precedent || maintenant - new Date(precedent.verifieLe) >= 10 * 60_000) await env.VEILLE.put('etat', JSON.stringify(etat));
  return { etat, alertes, change };
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const json = (o, cache = 20) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${cache}`, ...CORS } });

export default {
  async scheduled(_evt, env, ctx) {
    ctx.waitUntil(verifier(env).catch((e) => console.error('veille', e)));
  },
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const { pathname } = new URL(req.url);
    if (pathname === '/alertes') return json({ alertes: (await env.VEILLE.get('alertes', 'json')) ?? [] });
    if (pathname === '/engagements') return json({ engagements: (await env.VEILLE.get('engagements', 'json')) ?? [] }, 30);
    if (pathname === '/etat') return json((await env.VEILLE.get('etat', 'json')) ?? { verifieLe: null }, 5);
    if (pathname === '/verifier') {
      // Vérification à la demande (diagnostic) : au plus une toutes les 30 secondes.
      const precedent = await env.VEILLE.get('etat', 'json');
      if (precedent?.verifieLe && Date.now() - new Date(precedent.verifieLe) < 30_000) return json(precedent, 5);
      try { const r = await verifier(env); return json(r.etat, 5); } catch (e) { return json({ erreur: String(e?.stack ?? e) }, 0); }
    }
    if (pathname === '/' ) return json({ service: 'Veille d’Hémicycle', routes: ['/alertes', '/engagements', '/etat'] }, 300);
    return new Response('Introuvable', { status: 404, headers: CORS });
  },
};
