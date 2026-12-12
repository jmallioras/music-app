# HANDOFF · Εφαρμογή «Θεωρία» (PWA θεωρίας μουσικής)

Αυτό το αρχείο φτάνει για να ξεκινήσει ένα καινούριο chat (Claude Code ή claude.ai) χωρίς άλλο ιστορικό. Διάβασέ το ολόκληρο πριν γράψεις κώδικα.

## 1. Στόχος

Μία εφαρμογή για κινητό και υπολογιστή που μαζεύει όλα όσα φτιάξαμε για τα μαθήματα θεωρίας του John (πιάνο με κατεύθυνση τζαζ, Θεσσαλονίκη):

| Ενότητα | Τι κάνει | Πηγή σήμερα |
| --- | --- | --- |
| Ημερολόγιο | Τα μαθήματα με σημειώσεις, διορθώσεις, Tips, πεντάγραμμα, ασκήσεις | Claude Doc «Ημερολόγιο Θεωρίας Μουσικής» → `content/lessons/*.md` |
| Ασκήσεις ημέρας | Διαστήματα · Τονικότητες + διατονικές 7ες · Όλα τα είδη συγχορδιών από μια νότα. Ημερήσιοι στόχοι και μέρες στη σειρά | `legacy/theoria-imeras/index.html` |
| Δρόμος Πενταγράμμου | Γρήγορη ανάγνωση νοτών σε κλειδί Σολ, Φα, μικτό | `legacy/dromos-pentagrammou/index.html` |

Απαιτήσεις του John:
- **Κινητό πρώτα.** PWA που μπαίνει στην αρχική οθόνη και δουλεύει offline.
- **Αυτόματο deploy.** GitHub → Netlify σε κάθε push στο `main`.
- **Συγχρονισμός προόδου** κινητού και υπολογιστή (απόφαση 1β).
- **Το ημερολόγιο ζει και στο Claude Doc και στην εφαρμογή** (απόφαση 2β). Η εφαρμογή ενημερώνεται αυτόματα όταν προστίθεται μάθημα από το chat του claude.ai (βλ. §6).
- Στοίβα: επιλογή του Claude (απόφαση 3) → **Astro**, βλ. §3.

## 2. Ο χρήστης και ο τρόπος δουλειάς

- Γλώσσα: **ελληνικά** για όλο το περιεχόμενο και το UI. Αγγλικά μόνο στον κώδικα.
- Απαντήσεις σύντομες και ουσιαστικές.
- Ονόματα νοτών: Ντο Ρε Μι Φα Σολ Λα Σι, με ♯ ♭ ♮ 𝄪 𝄫. Τα σύμβολα συγχορδιών γράφονται λατινικά (Cmaj7, Dm7, G7, Bø7, Cdim7).
- Σε κάθε νέο μάθημα:
  - **διορθώνεις ευγενικά λάθη** στις σημειώσεις του (π.χ. «η V είναι 7ης, όχι maj7»),
  - βάζεις ενότητα **Tips**,
  - **σχεδιάζεις κλίμακες και συγχορδίες σε πεντάγραμμο**,
  - ρωτάς την ημερομηνία του μαθήματος αν δεν την έδωσε.
- Είναι δυνατός developer (lead ML engineer). Μην εξηγείς τα βασικά του git.

## 3. Αρχιτεκτονική

**Astro** (στατικό site, content collections για markdown) με **TypeScript**. Τα διαδραστικά κομμάτια είναι vanilla TS islands: δεν χρειάζεται React, ο κώδικας των artifacts είναι ήδη vanilla. **Vitest** για τα tests.

```
theoria/
  HANDOFF.md            ← αυτό το αρχείο
  CLAUDE.md             ← σύντομες οδηγίες για κάθε session
  netlify.toml          ← build, functions, headers
  astro.config.mjs      ← + @vite-pwa/astro
  src/
    lib/music.ts        ← νότες, διαστήματα, οπλισμοί, ορθογραφία συγχορδιών (από το legacy)
    lib/staff.ts        ← SVG renderer πενταγράμμου (ίδιος σε build και browser)
    lib/remark-staff.ts ← μετατρέπει ```staff blocks σε SVG στο build
    lib/progress.ts     ← localStorage + συγχρονισμός
    content/lessons/NN.md
    pages/
      index.astro       ← «Σήμερα»: πρόοδος, στόχοι, γρήγοροι σύνδεσμοι
      lessons/index.astro, lessons/[n].astro
      practice.astro    ← 3 ασκήσεις (tabs)
      drill.astro       ← Δρόμος Πενταγράμμου
  netlify/functions/progress.mts  ← GET/PUT προόδου σε Netlify Blobs
  public/fonts/         ← self-hosted Noto Music, Inter, Commissioner (για offline)
  public/icons/, manifest
  legacy/               ← τα παλιά artifacts, μόνο για αναφορά
  tests/                ← vitest για music.ts / staff.ts
```

Πλοήγηση κινητού: bottom tab bar με Σήμερα · Μαθήματα · Ασκήσεις · Πεντάγραμμο. (Το Σκονάκι αφαιρέθηκε με απόφαση του John· το `legacy/skonaki` μένει μόνο για αναφορά.)

Εμφάνιση: κράτα το ύφος του `legacy/theoria-imeras` (tokens, light/dark). Ενοποίησε τα τρία artifacts σε ένα design system. Σήμερα έχουν διαφορετικές γραμματοσειρές και παλέτες.

## 4. Πεντάγραμμο: κανόνες που έχουν ήδη δοκιμαστεί

- Γλυφές από **Noto Music** (Google Fonts, self-host για offline). Στη γραμματοσειρά: **1em = ύψος πενταγράμμου** (4 διαστήματα). Αν η απόσταση γραμμών είναι 10 px, τότε `font-size: 40`.
  - Κλειδί Σολ `U+1D11E`: baseline **πάνω στην κάτω γραμμή**.
  - ♯ `U+266F` και 𝄪 `U+1D12A`: baseline = y νότας + 0.13em.
  - ♭ `U+266D` και 𝄫 `U+1D12B`: baseline = y νότας + 0.10em.
  - ♮ `U+266E`: + 0.13em.
- Θέσεις: `step = octave*7 + letter − 30` (0 = κάτω γραμμή Μι4). `y = base − step * (gap/2)`. Βοηθητικές γραμμές σε ζυγά steps ≤ −2 και ≥ 10.
- Οπλισμός (κλειδί Σολ, steps):
  - διέσεις: Φα5 8, Ντο5 5, Σολ5 9, Ρε5 6, Λα4 3, Μι5 7, Σι4 4
  - υφέσεις: Σι4 4, Μι5 7, Λα4 3, Ρε5 6, Σολ4 2, Ντο5 5, Φα4 1
- Μετά από οπλισμό, οι νότες της κλίμακας **δεν** παίρνουν δικές τους αλλοιώσεις.
- Χρώματα με νόημα (ίδια παντού):
  - accent/μπλε = η νότα που άλλαξε, η blue note ή η 7η βαθμίδα
  - πορτοκαλί/warning = 4η βαθμίδα (avoid note) στο σχήμα λειτουργιών
  - κόκκινο/critical = avoid note στο σχήμα τονικών
  - πράσινο = τονική
- Bug που έχει ήδη φανεί: σε **SVG** το `el.hidden = …` δεν κάνει τίποτα. Χρησιμοποίησε `setAttribute/removeAttribute('hidden')`.

### Μορφή ```staff block στα μαθήματα

````md
```staff
{
 "title": "Τίτλος = το συμπέρασμα",
 "subtitle": "Υπόμνημα χρωμάτων",
 "clef": "treble",
 "key": -7,                       // προαιρετικό: +n διέσεις, −n υφέσεις
 "keyLabels": ["1. Σι", "..."],   // προαιρετικό: ετικέτες κάτω από τον οπλισμό
 "melodic": true,                 // groups = νότες στη σειρά
 "groups": [ {"label": "...", "notes": ["C4","D4","Eb4:accent","En4"]}, {"bar": true} ],
 "chords": [ {"label": "V · G7", "notes": ["G4","B4","D5","F5:crit"], "tag": {"text": "δεσπόζουσα", "color": "crit"}} ]
}
```
````

Νότα = `Γράμμα + (#|##|b|bb|n)? + οκτάβα`. Το `n` σημαίνει ρητό ♮. Προαιρετικό `:accent|warn|crit|good` για χρώμα. Δες τα 5 πραγματικά παραδείγματα στα `content/lessons/05–07.md`. Το Μάθημα 1 έχει έναν πίνακα («σκάλα ειδών») στη θέση διαγράμματος. Μπορεί να γίνει γραφικό αργότερα.

## 5. Συγχρονισμός προόδου (απόφαση 1β)

- Μοντέλο:
  ```
  { days: { "YYYY-MM-DD": { iv, keys, ch } },
    drill: { best },
    updatedAt }
  ```
  Στόχοι ημέρας: iv 10, keys 2, ch 1. Η σειρά ημερών μετράει τις μέρες όπου ολοκληρώθηκαν και οι τρεις στόχοι.
- Πηγή αλήθειας στη συσκευή: localStorage (δουλεύει offline). Στο άνοιγμα και μετά από κάθε αλλαγή γίνεται sync με `/.netlify/functions/progress`.
- **Merge = max ανά πεδίο ανά μέρα.** Οι μετρητές μόνο αυξάνονται, άρα δεν υπάρχουν συγκρούσεις.
- Αποθήκευση: **Netlify Blobs** (store `progress`, key `john`).
- Προστασία: ένα passphrase σε env var `APP_PASSPHRASE` στο Netlify. Ο client το ζητά μία φορά, το κρατά στο localStorage και το στέλνει σε header `x-passphrase`. Χωρίς σωστό passphrase η function απαντά 401 και η εφαρμογή συνεχίζει μόνο τοπικά.
- Μεταφορά της παλιάς προόδου: διάβασε τα keys `theoria-daily` και `staffDrillBest` του legacy, αν υπάρχουν στην ίδια συσκευή. Διαφορετικό origin σημαίνει ότι πιθανότατα δεν υπάρχουν, και αυτό είναι αποδεκτό.

## 6. Ροή «νέο μάθημα» (απόφαση 2β: Doc + εφαρμογή)

Ο John γράφει τις σημειώσεις στο **chat του claude.ai μέσα στο Project «Music Theory»**. Εκεί ο Claude:
1. Ενημερώνει το Claude Doc «Ημερολόγιο Θεωρίας Μουσικής» όπως μέχρι τώρα: γραμμή στο Ευρετήριο, ενότητα μαθήματος με διαγράμματα.
2. Γράφει το ίδιο περιεχόμενο ως `content/lessons/NN.md`, με frontmatter και ```staff blocks στη θέση των διαγραμμάτων.
3. **Κάνει commit στο `main` του repo** → το Netlify κάνει deploy μόνο του.
   - Αυτό απαιτεί το repo να είναι συνδεδεμένο στο session του claude.ai (GitHub access).
   - Αν δεν είναι διαθέσιμο, ο Claude δίνει το `.md` έτοιμο και ο John το ανεβάζει από το GitHub web («Add file»), ή το περνά ένα Claude Code session.

Το Doc και το repo πρέπει να μένουν **ίδια σε περιεχόμενο**. Αν τα αλλάξει ο John με το χέρι, η πηγή αλήθειας για την εφαρμογή είναι το repo. Αν ζητηθεί, ο Claude εξάγει ξανά το Doc και κάνει diff.

Frontmatter:

```yaml
---
number: 8
title: "Σύντομος τίτλος"
date: 2026-12-04
---
```

Σκελετός κάθε μαθήματος:
1. Μία πρόταση-περίληψη.
2. `###` ενότητες θεωρίας με πίνακες και ```staff.
3. `### Tips`
4. `### Να εξασκήσω` με `- [ ]`.

Προσοχή στο markdown: γραμμή λίστας που αρχίζει με `+` (π.χ. `- + 1 ημιτόνιο`) γίνεται εμφωλευμένη λίστα. Γράφε `+1`.

## 7. Ορόσημα και κριτήρια αποδοχής

| # | Ορόσημο | Έτοιμο όταν |
| --- | --- | --- |
| M1 | Scaffold Astro + `netlify.toml` + πρώτο deploy | Το site του Netlify δείχνει κενή αρχική. Ένα push αλλάζει τη σελίδα χωρίς χειροκίνητο βήμα |
| M2 | `music.ts` + `staff.ts` από το legacy, με tests | Tests για: οπλισμούς των 15 μειζόνων, διατονικές 7ες (Σολ: Gmaj7 Am7 Bm7 Cmaj7 D7 Em7 F♯ø7), ορθογραφία συγχορδιών (π.χ. B♭dim7 = Σι♭ Ρε♭ Φα♭ Λα♭♭), διαστήματα |
| M3 | Μαθήματα | Τα 7 μαθήματα με πίνακες, checkboxes και όλα τα ```staff σωστά σε κινητό, light και dark |
| M4 | Ασκήσεις, Πεντάγραμμο | Ίδια λειτουργικότητα με τα legacy, ενιαίο design |
| M5 | PWA | Εγκατάσταση σε iOS/Android, offline λειτουργία μετά την πρώτη φόρτωση |
| M6 | Sync | Πρόοδος από το κινητό φαίνεται στο laptop μετά από refresh. Offline αλλαγές συγχωνεύονται |

Μετά από κάθε ορόσημο: commit, push, έλεγχος του deploy, και μία πρόταση στον John για το τι άλλαξε.

## 8. Ρύθμιση (ο John, μία φορά)

1. GitHub: νέο **κενό** repo `theoria` (private).
2. Claude Code (claude.ai/code ή desktop): session πάνω στο repo. Ανέβασε το zip αυτού του φακέλου και ζήτα «Διάβασε το HANDOFF.md και ξεκίνα από το M1».
3. Netlify, μετά το M1:
   - «Add new site → Import from Git → theoria».
   - Τα build settings διαβάζονται από το `netlify.toml`.
   - Πρόσθεσε env var `APP_PASSPHRASE`.
   - Εναλλακτικά, ζήτα από το chat του claude.ai να το στήσει, γιατί έχει σύνδεση Netlify.
4. claude.ai Project «Music Theory»: δώσε στο chat πρόσβαση στο repo `theoria`, ώστε τα νέα μαθήματα να γίνονται commit αυτόματα (§6).

## 9. Ανοιχτά θέματα

- Ημερομηνία Μαθήματος 7: 27 Νοε 2026 (υπόθεση, να επιβεβαιωθεί). Οι υπόλοιπες έχουν οριστεί από τον John στο Ευρετήριο του Doc.
- Ο Δρόμος Πενταγράμμου έχει σήμερα εύρος Ντο4–Λα5 (Σολ) και Μι2–Ντο4 (Φα). Ίσως αργότερα: επιλογή εύρους με περισσότερες βοηθητικές γραμμές.
- Ιδέες μετά το M6 (όχι τώρα): ήχος με Web Audio στις ασκήσεις, άσκηση λειτουργιών Τ/Υ/Δ, άσκηση blues κλιμάκων.

## 10. Σύνδεσμοι (claude.ai, ιδιωτικά στον John)

- Ημερολόγιο (Claude Doc): https://claude.ai/code/artifact/ed07adfa-11db-4577-ac67-533c38ded19d
- Η Θεωρία της Ημέρας: https://claude.ai/artifact/GZu7QsD9U7kCr2J7xbMb1F
- Δρόμος Πενταγράμμου: https://claude.ai/artifact/8CT1RTvQVenPrUZLWq3zce
- Σκονάκι Θεωρίας Α΄: https://claude.ai/artifact/PYchDuoUhFBc7z7imrR3X6

## 11. Κατάσταση (Δεκ 2026)

M1–M6 ολοκληρωμένα. Site: https://phenomenal-eclair-58dc22.netlify.app (Netlify project `phenomenal-eclair-58dc22`, deploy από το `main` του `jmallioras/music-app`).

Διαφορές από το αρχικό σχέδιο:
- Astro 7: τα remark plugins χρειάζονται το `@astrojs/markdown-remark`. Το build τρέχει με `--force`, ώστε αλλαγές στο `staff.ts` να ξαναζωγραφίζουν τα μαθήματα.
- PWA χωρίς `@vite-pwa/astro`: το `integrations/service-worker.ts` γράφει το `dist/sw.js` με precache όλων των αρχείων (σελίδες network-first, assets cache-first).
- Η πρόοδος περιλαμβάνει και τα checkboxes των μαθημάτων (`tasks`, κερδίζει η πιο πρόσφατη αλλαγή ανά μάθημα).
- Το passphrase στέλνεται URI-encoded στο `x-passphrase`, ώστε να δουλεύουν και ελληνικά.
- Άσκηση ακοής (καρτέλα «Ακοή», `/practice/#ear`): `src/lib/ear.ts` (ερωτήσεις), `src/lib/audio.ts` (Web Audio synth, ξεκλείδωμα iOS), `src/scripts/ear-practice.ts` (UI). Ανιόντα, κατιόντα, μικτά, αρμονικά. Στόχος `ear` 10/μέρα, εκτός σερί.
- Εμφάνιση τύπου iOS: system font, grouped κάρτες, δαχτυλίδια στόχων, θολό tab bar με safe-area, view transitions.
- Μάθημα 9: block ```cycle (`src/lib/cycle.ts`) = διαδραστικός κύκλος ii–V–I σε grand staff (`renderGrandStaff` στο `staff.ts`, δεδομένα από `guideToneCycle` στο `music.ts`), δύο τονικότητες ανά σελίδα, με κουμπιά «Επόμενες» και «Άκου». Το script είναι στο `src/pages/lessons/[n].astro`.
