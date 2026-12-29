# Θεωρία: οδηγίες για κάθε session

- Πριν από οτιδήποτε άλλο, διάβασε το `HANDOFF.md`.
- Περιεχόμενο και UI στα ελληνικά. Οι απαντήσεις προς τον John σύντομες.
- Νέο μάθημα: `src/content/lessons/NN.md` με frontmatter (number, title, date, practice). Δομή: περίληψη, θεωρία με ```staff, `### Tips`, `### Να εξασκήσω`. Διόρθωσε λάθη στις σημειώσεις. Ρώτα την ημερομηνία αν λείπει. Το `practice` λέει τι ρωτάει το «Εξάσκησε αυτό»: θέματα ή στοιχεία από το `src/lib/questions.ts`, π.χ. `practice: [gt, "sc:blue"]`.
- Το πεντάγραμμο ζωγραφίζεται μόνο από το `src/lib/staff.ts`. Τα μουσικά δεδομένα έρχονται μόνο από το `src/lib/music.ts`. Μετά από αλλαγές σε αυτά, τρέξε `npm test`.
- Deploy: push στο `main` → Netlify. Μην κάνεις commit secrets. Το `APP_PASSPHRASE` ζει μόνο στο Netlify.
- Χάρτης για jazz: `src/lib/path.ts` (σταθμοί με τη σειρά), μικρά μαθήματα στο `src/content/minis/*.md`, οι ερωτήσεις τους στο `src/lib/jazz-questions.ts`. Όταν ένα μάθημα καλύψει θέμα του χάρτη, πρόσθεσε τον αριθμό του στον σταθμό.
