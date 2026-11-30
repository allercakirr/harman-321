import { LOCAL_CLUBS, LOCAL_PLAYERS } from '../data/footballDb';
import { Club, Footballer, ValidationResult } from '../types/game';

const qidCache = new Map<string, string | null>();
const logoCache = new Map<string, string | null>();
const intersectionCache = new Map<string, Footballer[]>();
const dynamicClubCache = new Map<string, Club[]>();

export function normalizeText(input: string): string {
  return input
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export function isNameMatch(query: string, candidateName: string, aliases: string[] = []): boolean {
  const q = normalizeText(query);
  if (q.length < 3) return false;

  const targets = [candidateName, ...aliases].map(normalizeText);
  for (const target of targets) {
    if (target === q) return true;
    const words = target.split(' ');
    // Exact last name or unique mononym match when >= 4 chars
    if (q.length >= 4 && words.some((w) => w === q)) return true;
    // Fuzzy full-name match
    if (q.length >= 5) {
      const dist = levenshtein(q, target);
      const maxAllowed = target.length >= 10 ? 2 : 1;
      if (dist <= maxAllowed) return true;
      // Fuzzy last-name match for single-word guesses like "Snejder" -> "Sneijder"
      if (!q.includes(' ') && q.length >= 5) {
        for (const w of words) {
          if (w.length >= 5 && levenshtein(q, w) <= 1) return true;
        }
      }
    }
  }
  return false;
}

function hashColors(seed: string): [string, string] {
  const palettes: [string, string][] = [
    ['#E11D48', '#FFFFFF'],
    ['#2563EB', '#FACC15'],
    ['#059669', '#FFFFFF'],
    ['#7C3AED', '#FDE047'],
    ['#EA580C', '#111827'],
    ['#0891B2', '#FFFFFF'],
    ['#B91C1C', '#111827'],
    ['#1D4ED8', '#FFFFFF'],
    ['#CA8A04', '#111827'],
  ];
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return palettes[h % palettes.length];
}

function makeShortName(name: string): string {
  const cleaned = name
    .replace(/\b(FC|CF|SK|SC|AC|AS|SS|SV|FK|JK|F\.C\.|S\.K\.|A\.F\.C\.|C\.F\.)\b/gi, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1].slice(0, 2)).toUpperCase();
  }
  return (cleaned.slice(0, 3) || name.slice(0, 3)).toUpperCase();
}

export function searchLocalClubs(query: string): Club[] {
  const q = normalizeText(query);
  if (!q) return LOCAL_CLUBS.slice(0, 24);

  const scored: { club: Club; score: number }[] = [];
  for (const club of LOCAL_CLUBS) {
    const nameNorm = normalizeText(club.name);
    const shortNorm = normalizeText(club.shortName);
    const aliasesNorm = club.aliases.map(normalizeText);

    if (nameNorm === q || shortNorm === q || aliasesNorm.includes(q)) {
      scored.push({ club, score: 100 });
    } else if (nameNorm.startsWith(q) || aliasesNorm.some((a) => a.startsWith(q))) {
      scored.push({ club, score: 80 });
    } else if (nameNorm.includes(q) || aliasesNorm.some((a) => a.includes(q))) {
      scored.push({ club, score: 50 });
    }
  }
  scored.sort((a, b) => b.score - a.score || a.club.name.localeCompare(b.club.name, 'tr'));
  return scored.map((s) => s.club);
}

const CLUB_DESC_REGEX =
  /(football|soccer|futbol|club|kulüb|kulup|spor|sport|team|takım|league|lig|calcio|fußball|fussball|balompié|fútbol|associazione|athletic|united|wanderers|rovers)/i;

export async function searchWikidataClubs(query: string): Promise<Club[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  const cacheKey = normalizeText(trimmed);
  if (dynamicClubCache.has(cacheKey)) {
    return dynamicClubCache.get(cacheKey)!;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      trimmed
    )}&language=en&uselang=tr&type=item&limit=12&format=json&origin=*`;

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const data = await res.json();
    const items = Array.isArray(data.search) ? data.search : [];

    const clubs: Club[] = [];
    for (const item of items) {
      const desc = `${item.description || ''} ${item.label || ''}`;
      if (!CLUB_DESC_REGEX.test(desc)) continue;
      // Skip players/managers/stadiums/seasons
      if (/(player|futbolcu|manager|coach|stadium|stadyum|season|sezon|match|derby|film|song)/i.test(item.description || '')) {
        continue;
      }
      const label = item.label || trimmed;
      const alreadyLocal = LOCAL_CLUBS.some(
        (c) => normalizeText(c.name) === normalizeText(label) || c.qid === item.id
      );
      if (alreadyLocal) continue;

      clubs.push({
        id: `wd-${item.id}`,
        qid: item.id,
        name: label,
        shortName: makeShortName(label),
        country: 'WD',
        colors: hashColors(item.id),
        aliases: [label.toLowerCase()],
        wikidataSearch: label,
        isDynamic: true,
      });
    }

    dynamicClubCache.set(cacheKey, clubs.slice(0, 6));
    return clubs.slice(0, 6);
  } catch {
    return [];
  }
}

export function createCustomClub(name: string): Club {
  const clean = name.trim();
  const slug = `custom-${normalizeText(clean).replace(/\s+/g, '-')}`;
  return {
    id: slug,
    name: clean,
    shortName: makeShortName(clean),
    country: 'ÖZL',
    colors: hashColors(clean),
    aliases: [clean.toLowerCase()],
    wikidataSearch: clean,
    isDynamic: true,
  };
}

export async function resolveClubQid(club: Club): Promise<string | null> {
  if (club.qid) return club.qid;
  if (qidCache.has(club.id)) return qidCache.get(club.id)!;

  const searchTerm = club.wikidataSearch || club.name;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      searchTerm
    )}&language=en&type=item&limit=6&format=json&origin=*`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data.search) ? data.search : [];

    const match =
      items.find(
        (it: { description?: string }) =>
          it.description &&
          /(football|soccer|futbol|sports club|club|association football)/i.test(it.description) &&
          !/(women|female|kadın|youth|under-|u19|u21|basketball|basketbol|volleyball|voleybol|stadium|season)/i.test(
            it.description
          )
      ) || items[0];

    const qid = match?.id || null;
    qidCache.set(club.id, qid);
    if (qid) club.qid = qid;
    return qid;
  } catch {
    return null;
  }
}

export async function fetchClubLogoUrl(club: Club): Promise<string | null> {
  if (club.logoUrl) return club.logoUrl;
  if (logoCache.has(club.id)) return logoCache.get(club.id)!;

  try {
    const qid = await resolveClubQid(club);
    if (!qid) {
      logoCache.set(club.id, null);
      return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}&props=claims&format=json&origin=*`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;

    const data = await res.json();
    const claims = data?.entities?.[qid]?.claims;
    const p154 = claims?.P154?.[0]?.mainsnak?.datavalue?.value;
    const p94 = claims?.P94?.[0]?.mainsnak?.datavalue?.value;
    const fileName = typeof p154 === 'string' ? p154 : typeof p94 === 'string' ? p94 : null;

    if (!fileName) {
      logoCache.set(club.id, null);
      return null;
    }

    const commonsUrl = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
      fileName.replace(/ /g, '_')
    )}?width=180`;
    logoCache.set(club.id, commonsUrl);
    club.logoUrl = commonsUrl;
    return commonsUrl;
  } catch {
    return null;
  }
}

export function getLocalCommonPlayers(clubA: Club, clubB: Club): Footballer[] {
  return LOCAL_PLAYERS.filter((p) => {
    const hasA = p.clubs.some((c) => c.clubId === clubA.id);
    const hasB = p.clubs.some((c) => c.clubId === clubB.id);
    return hasA && hasB;
  });
}

export async function fetchWikidataCommonPlayers(clubA: Club, clubB: Club): Promise<Footballer[]> {
  const pairKey = [clubA.id, clubB.id].sort().join('::');
  if (intersectionCache.has(pairKey)) {
    return intersectionCache.get(pairKey)!;
  }

  const [qidA, qidB] = await Promise.all([resolveClubQid(clubA), resolveClubQid(clubB)]);
  if (!qidA || !qidB || qidA === qidB) {
    return [];
  }

  const sparql = `
    SELECT DISTINCT ?player ?playerLabel WHERE {
      ?player wdt:P31 wd:Q5 ;
              wdt:P106 wd:Q937857 ;
              wdt:P54 wd:${qidA} ;
              wdt:P54 wd:${qidB} .
      SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en,es,it,de,fr,pt". }
    }
    LIMIT 120
  `;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/sparql-results+json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return [];
    const data = await res.json();
    const bindings = data?.results?.bindings || [];

    const players: Footballer[] = bindings
      .map((b: { player?: { value: string }; playerLabel?: { value: string } }) => {
        const uri = b.player?.value || '';
        const qid = uri.split('/').pop() || '';
        const label = b.playerLabel?.value || '';
        if (!label || /^Q\d+$/.test(label)) return null;
        return {
          id: `wd-${qid}`,
          name: label,
          source: 'wikidata' as const,
          clubs: [
            { clubId: clubA.id, clubName: clubA.name },
            { clubId: clubB.id, clubName: clubB.name },
          ],
        };
      })
      .filter(Boolean) as Footballer[];

    intersectionCache.set(pairKey, players);
    return players;
  } catch {
    return [];
  }
}

async function verifyPlayerDirectlyOnWikidata(
  query: string,
  clubA: Club,
  clubB: Club
): Promise<ValidationResult | null> {
  try {
    const [qidA, qidB] = await Promise.all([resolveClubQid(clubA), resolveClubQid(clubB)]);
    if (!qidA || !qidB) return null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      query.trim()
    )}&language=en&uselang=tr&type=item&limit=5&format=json&origin=*`;
    const sRes = await fetch(searchUrl, { signal: controller.signal });
    if (!sRes.ok) {
      clearTimeout(timeout);
      return null;
    }
    const sData = await sRes.json();
    const candidates = (sData.search || []).filter(
      (it: { description?: string }) =>
        !it.description || /(football|futbol|soccer|player|oyuncu|midfielder|forward|defender|goalkeeper|striker|winger)/i.test(it.description)
    );

    if (!candidates.length) {
      clearTimeout(timeout);
      return null;
    }

    const ids = candidates.map((c: { id: string }) => c.id).join('|');
    const entUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids}&props=claims|labels&languages=tr|en&format=json&origin=*`;
    const eRes = await fetch(entUrl, { signal: controller.signal });
    clearTimeout(timeout);
    if (!eRes.ok) return null;
    const eData = await eRes.json();

    for (const c of candidates) {
      const entity = eData.entities?.[c.id];
      const p54 = entity?.claims?.P54 || [];
      const clubQids = new Set<string>(
        p54
          .map((claim: { mainsnak?: { datavalue?: { value?: { id?: string } } } }) =>
            claim?.mainsnak?.datavalue?.value?.id
          )
          .filter(Boolean)
      );

      if (clubQids.has(qidA) && clubQids.has(qidB)) {
        const displayName =
          entity?.labels?.tr?.value || entity?.labels?.en?.value || c.label || query.trim();
        return {
          valid: true,
          source: 'wikidata',
          player: {
            id: `wd-${c.id}`,
            name: displayName,
            source: 'wikidata',
            clubs: [
              { clubId: clubA.id, clubName: clubA.name },
              { clubId: clubB.id, clubName: clubB.name },
            ],
          },
          ermanSpell: clubA.name,
          htalksSpell: clubB.name,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function validatePlayerAnswer(
  guess: string,
  clubA: Club,
  clubB: Club,
  prefetchedWikidataPlayers: Footballer[],
  enableWikidataLive: boolean
): Promise<ValidationResult> {
  const cleaned = guess.trim();
  if (cleaned.length < 3) {
    return { valid: false, source: 'local', reason: 'En az 3 harf yazmalısın.' };
  }

  // 1. Check local database first (0ms)
  const localCommon = getLocalCommonPlayers(clubA, clubB);
  const localHit = localCommon.find((p) => isNameMatch(cleaned, p.name, p.aliases));
  if (localHit) {
    const spellA = localHit.clubs.find((c) => c.clubId === clubA.id)?.years;
    const spellB = localHit.clubs.find((c) => c.clubId === clubB.id)?.years;
    return {
      valid: true,
      player: localHit,
      ermanSpell: spellA,
      htalksSpell: spellB,
      source: 'local',
    };
  }

  // 2. Check prefetched Wikidata intersection pool
  const wdPoolHit = prefetchedWikidataPlayers.find((p) => isNameMatch(cleaned, p.name, p.aliases));
  if (wdPoolHit) {
    return {
      valid: true,
      player: wdPoolHit,
      ermanSpell: 'Wikidata Doğrulandı',
      htalksSpell: 'Wikidata Doğrulandı',
      source: 'wikidata',
    };
  }

  // 3. Direct Wikidata check for obscure/any footballer in history
  if (enableWikidataLive) {
    const directHit = await verifyPlayerDirectlyOnWikidata(cleaned, clubA, clubB);
    if (directHit) return directHit;
  }

  // Helpful hint if player exists in local DB but didn't play for both
  const knownLocal = LOCAL_PLAYERS.find((p) => isNameMatch(cleaned, p.name, p.aliases));
  if (knownLocal) {
    const hasA = knownLocal.clubs.some((c) => c.clubId === clubA.id);
    const hasB = knownLocal.clubs.some((c) => c.clubId === clubB.id);
    if (hasA && !hasB) {
      return {
        valid: false,
        source: 'local',
        reason: `${knownLocal.name} ${clubA.name} forması giydi ama ${clubB.name} kaydı bulunamadı!`,
      };
    }
    if (!hasA && hasB) {
      return {
        valid: false,
        source: 'local',
        reason: `${knownLocal.name} ${clubB.name} forması giydi ama ${clubA.name} kaydı bulunamadı!`,
      };
    }
    return {
      valid: false,
      source: 'local',
      reason: `${knownLocal.name} bu iki takımda birlikte oynamamış görünüyor!`,
    };
  }

  return {
    valid: false,
    source: enableWikidataLive ? 'wikidata' : 'local',
    reason: `"${cleaned}" için iki kulüp kesişimi doğrulanamadı.`,
  };
}

export function getAutocompletePlayers(query: string, extraPlayers: Footballer[] = []): string[] {
  const q = normalizeText(query);
  if (q.length < 2) return [];

  const seen = new Set<string>();
  const results: string[] = [];

  const allPool = [...LOCAL_PLAYERS, ...extraPlayers];
  for (const p of allPool) {
    const norm = normalizeText(p.name);
    const aliasMatch = (p.aliases || []).some((a) => normalizeText(a).includes(q));
    if (norm.includes(q) || aliasMatch) {
      if (!seen.has(norm)) {
        seen.add(norm);
        results.push(p.name);
      }
    }
    if (results.length >= 8) break;
  }
  return results;
}

export function getRandomPlayablePair(excludeIds: string[] = []): [Club, Club] {
  // Build candidate pairs that have at least 2 common local players for super fun gameplay
  const pairs: [Club, Club][] = [];
  const topClubs = LOCAL_CLUBS.slice(0, 65);
  for (let i = 0; i < topClubs.length; i++) {
    for (let j = i + 1; j < topClubs.length; j++) {
      const a = topClubs[i];
      const b = topClubs[j];
      const key = `${a.id}:${b.id}`;
      if (excludeIds.includes(key)) continue;
      const common = getLocalCommonPlayers(a, b);
      if (common.length >= 2) {
        pairs.push([a, b]);
      }
    }
  }
  if (!pairs.length) {
    return [LOCAL_CLUBS[0], LOCAL_CLUBS[22]];
  }
  const picked = pairs[Math.floor(Math.random() * pairs.length)];
  return Math.random() > 0.5 ? picked : [picked[1], picked[0]];
}

export function mergeUniquePlayers(local: Footballer[], wikidata: Footballer[]): Footballer[] {
  const map = new Map<string, Footballer>();
  for (const p of local) {
    map.set(normalizeText(p.name), p);
  }
  for (const p of wikidata) {
    const key = normalizeText(p.name);
    if (!map.has(key)) {
      map.set(key, p);
    }
  }
  return Array.from(map.values());
}
