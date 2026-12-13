"""
Seed public/contestInfo.csv from the infobox of each year's Wikipedia article.

Pulls host city and country, venue, dates, presenters, slogan, host
broadcaster and edition number. The output is a starting point: check it by
hand before committing, and keep hand edits (notes, on_behalf_of, fixes) by
running with --merge, which only fills cells that are still empty.

usage (from the repo root):
  python3 scripts/contestInfoSeed.py                # write a fresh file
  python3 scripts/contestInfoSeed.py --merge        # fill blanks only
  add --cache /some/file.json to save the downloaded articles and reuse them
"""

import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'contestInfo.csv')
COUNTRIES_TS = os.path.join(ROOT, 'src', 'data', 'Countries.ts')

FIRST_YEAR, LAST_YEAR = 1956, 2026
CANCELLED = {'2020'}

FIELDS = [
    'year', 'edition', 'status', 'host_country_id', 'host_city', 'venue',
    'sf1_date', 'sf2_date', 'final_date', 'presenters', 'slogan',
    'broadcaster', 'on_behalf_of', 'notes', 'source',
]

# names the infoboxes use that differ from Countries.ts
COUNTRY_ALIASES = {
    'west germany': 'de',
    'the netherlands': 'nl',
    'uk': 'gb',
    'england': 'gb',
    'scotland': 'gb',
    'czech republic': 'cz',
    'serbia and montenegro': 'cs',
    'bosnia and herzegovina': 'ba',
}

API = 'https://en.wikipedia.org/w/api.php'


def load_countries():
    text = open(COUNTRIES_TS, encoding='utf-8').read()
    pairs = re.findall(r"name: '([^']+)', key: '([a-z]{2})'", text)
    mapping = {name.lower(): key for name, key in pairs}
    mapping.update(COUNTRY_ALIASES)
    return mapping


def fetch_all(years, cache=None):
    """
    each year's article wikitext, keyed by year. Fetched 35 titles per request
    (the API allows 50 with content) so the whole run is two calls; a cache
    file keeps reruns off the API while tuning the parsing.
    """
    if cache and os.path.exists(cache):
        return json.load(open(cache, encoding='utf-8'))

    texts = {}
    for i in range(0, len(years), 35):
        chunk = years[i:i + 35]
        params = {
            'action': 'query', 'prop': 'revisions', 'rvprop': 'content',
            'rvslots': 'main', 'format': 'json', 'formatversion': '2',
            'redirects': '1',
            'titles': '|'.join(f'Eurovision Song Contest {y}' for y in chunk),
        }
        req = urllib.request.Request(
            f'{API}?{urllib.parse.urlencode(params)}',
            headers={'User-Agent': 'eurovision-ranker-contest-info-seed/1.0'},
        )
        for attempt in range(5):
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    data = json.load(resp)
                break
            except urllib.error.HTTPError as e:
                if e.code != 429 or attempt == 4:
                    raise
                time.sleep(30 * (attempt + 1))
        for page in data['query']['pages']:
            if 'revisions' in page:
                texts[page['title'][-4:]] = page['revisions'][0]['slots']['main']['content']
        time.sleep(5)

    if cache:
        json.dump(texts, open(cache, 'w', encoding='utf-8'))
    return texts


def infobox(text):
    """the top-level `| key = value` pairs of the first infobox"""
    start = text.lower().find('{{infobox')
    if start < 0:
        return {}
    depth, i = 0, start
    while i < len(text):
        if text.startswith('{{', i):
            depth += 1
            i += 2
        elif text.startswith('}}', i):
            depth -= 1
            i += 2
            if depth == 0:
                break
        else:
            i += 1
    body = text[start + 2:i - 2]

    # split on pipes at depth 0 only
    parts, depth, cur, j = [], 0, '', 0
    while j < len(body):
        two = body[j:j + 2]
        if two in ('{{', '[['):
            depth += 1
            cur += two
            j += 2
        elif two in ('}}', ']]'):
            depth -= 1
            cur += two
            j += 2
        elif body[j] == '|' and depth == 0:
            parts.append(cur)
            cur = ''
            j += 1
        else:
            cur += body[j]
            j += 1
    parts.append(cur)

    fields = {}
    for part in parts[1:]:
        if '=' in part:
            k, v = part.split('=', 1)
            fields[k.strip().lower()] = v.strip()
    return fields


def _template(body):
    """plain text for one innermost {{template}}, given what's between the braces"""
    args = [a.strip() for a in body.split('|')]
    name = args[0].lower()
    pos = [a for a in args[1:] if not re.match(r'^[a-z_ -]+=', a, re.I)]
    if name in ('lang', 'langr', 'lang-rtl'):
        return pos[1] if len(pos) > 1 else ''
    if name in ('esc', 'esccnty', 'nowrap', 'small', 'nobr'):
        return pos[0] if pos else ''
    if name in ('ubl', 'unbulleted list', 'hlist', 'flatlist', 'plainlist', 'plain list'):
        return '\n'.join(a.lstrip('* ') for a in pos for a in a.split('\n'))
    if name in ('start date', 'start date and age'):
        nums = [a for a in pos if a.isdigit()]
        if len(nums) >= 3:
            return f'{int(nums[2])} {datetime(2000, int(nums[1]), 1):%B} {nums[0]}'
    return ''


def clean(value, sep='; '):
    """wikitext to plain text; list items and line breaks join with `sep`"""
    v = re.sub(r'<!--.*?-->', '', value, flags=re.S)
    v = re.sub(r'<ref[^>]*/>', '', v)
    v = re.sub(r'<ref[^>]*>.*?</ref>', '', v, flags=re.S)
    v = re.sub(r'<br\s*/?>', '\n', v, flags=re.I)
    v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', v)
    for _ in range(6):
        v = re.sub(r'\{\{([^{}]*)\}\}', lambda m: _template(m.group(1)), v)
    v = re.sub(r'<[^>]+>', '', v)
    v = v.replace("'''", '').replace("''", '').replace('&nbsp;', ' ')
    items = [re.sub(r'\s+', ' ', s).strip(' ,;*') for s in v.split('\n')]
    return sep.join(s for s in items if s)


def broadcaster(value):
    """the short names, e.g. 'RAI' or 'SRG SSR; RSI'; the full name when there's none"""
    lines = clean(value, '\n').split('\n')
    short = []
    for line in lines:
        m = re.search(r'\(([^()]+)\)\s*$', line)
        short.append(m.group(1) if m else line)
    return '; '.join(s for s in short if s)


def presenters(value):
    """'; '-joined names. A heading line such as 'Final:' tags the names after it."""
    out, tag = [], ''
    for line in clean(value, '\n').split('\n'):
        if line.endswith(':'):
            tag = line[:-1].strip().lower()
        elif line:
            out.append(f'{line} ({tag})' if tag and '(' not in line else line)
    return '; '.join(out)


def iso_date(value):
    text = clean(value, ' ')
    m = re.search(r'(\d{1,2}) (\w+) (\d{4})', text)
    if not m:
        return ''
    try:
        return datetime.strptime(' '.join(m.groups()), '%d %B %Y').strftime('%Y-%m-%d')
    except ValueError:
        return ''


ORDINALS = {'first': '1', 'second': '2', 'third': '3', 'fourth': '4', 'fifth': '5',
            'sixth': '6', 'seventh': '7', 'eighth': '8', 'ninth': '9', 'tenth': '10'}


def edition(text):
    m = re.search(r'was the (\d+)(?:st|nd|rd|th|) edition', text)
    if m:
        return m.group(1)
    m = re.search(r'was the (\w+) edition', text)
    return ORDINALS.get(m.group(1).lower(), '') if m else ''


def seed_year(year, text, countries):
    box = infobox(text)

    venue_lines = clean(box.get('venue', ''), '\n').split('\n')
    venue = venue_lines[0] if venue_lines else ''
    place = venue_lines[-1] if len(venue_lines) > 1 else ''
    city, country = '', ''
    if ',' in place:
        city, country = [s.strip() for s in place.rsplit(',', 1)]

    return {
        'year': year,
        'edition': '' if year in CANCELLED else edition(text),
        'status': 'cancelled' if year in CANCELLED else 'held',
        'host_country_id': countries.get(country.lower(), ''),
        'host_city': city,
        'venue': re.sub(r'\s*\(.*?\)\s*$', '', venue),
        'sf1_date': iso_date(box.get('semi1', box.get('semi', ''))),
        'sf2_date': iso_date(box.get('semi2', '')),
        'final_date': iso_date(box.get('final', '')),
        'presenters': presenters(box.get('presenters') or box.get('presenter', '')),
        'slogan': clean(box.get('theme', '')),
        'broadcaster': broadcaster(box.get('host') or box.get('host_broadcaster', '')),
        'on_behalf_of': '',
        'notes': '',
        'source': f'https://en.wikipedia.org/wiki/Eurovision_Song_Contest_{year}',
    }


def main():
    merge = '--merge' in sys.argv
    cache = sys.argv[sys.argv.index('--cache') + 1] if '--cache' in sys.argv else None
    countries = load_countries()
    years = [str(y) for y in range(LAST_YEAR, FIRST_YEAR - 1, -1)]
    texts = fetch_all(years, cache)

    existing = {}
    if merge and os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            existing = {row['year']: row for row in csv.DictReader(f)}

    rows = []
    for year in years:
        if year in texts:
            fresh = seed_year(year, texts[year], countries)
        else:  # a blank row is easy to spot
            print(f'{year}: no article', file=sys.stderr)
            fresh = {'year': year}
        old = existing.get(year, {})
        rows.append({k: old.get(k) or fresh.get(k, '') for k in FIELDS})

    with open(OUT, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)
    print(f'wrote {len(rows)} rows to {OUT}', file=sys.stderr)


if __name__ == '__main__':
    main()
